package main

import (
	"bufio"
	"encoding/binary"
	"io"
	"math"
	"os"
	"runtime"
	"sort"
	"strconv"
	"sync"
)

const (
	trimPad = 8
	level   = 127.5
)

var lutGray4 = [4]uint8{0, 85, 170, 255}

type Pt struct{ X, Y float64 }

type Op struct {
	Kind byte // 'L' or 'C'
	P1   Pt
	P2   Pt
	P3   Pt
}

type ContourRec struct {
	Pts  []Pt
	Area float64
	BMax float64
	CID  int
	CB   int
}

type HashCand struct {
	Idx       int
	Pts       []Pt
	Area      float64
	Sol       float64
	Center    Pt
	U         Pt
	Maj       float64
	Mnr       float64
	Aspect    float64
	Elongated bool
}

type Job struct {
	ID   uint32
	W    uint16
	H    uint16
	Data []byte
}

type Result struct {
	ID   uint32
	TW   uint16
	TH   uint16
	Path []byte
}

// ---------------------------------------------------------------------------
// Basic math helpers
// ---------------------------------------------------------------------------

func dist(a, b Pt) float64 {
	return math.Hypot(a.X-b.X, a.Y-b.Y)
}

func dot(a, b Pt) float64 {
	return a.X*b.X + a.Y*b.Y
}

func unit(v Pt) Pt {
	n := math.Hypot(v.X, v.Y)
	if n > 1e-9 {
		return Pt{v.X / n, v.Y / n}
	}
	return Pt{1, 0}
}

func clampF(v, lo, hi float64) float64 {
	if v < lo {
		return lo
	}
	if v > hi {
		return hi
	}
	return v
}

func percentileSorted(s []float64, p float64) float64 {
	n := len(s)
	if n == 0 {
		return 0
	}
	if n == 1 {
		return s[0]
	}
	idx := p / 100.0 * float64(n-1)
	lo := int(math.Floor(idx))
	hi := int(math.Ceil(idx))
	if lo == hi {
		return s[lo]
	}
	f := idx - float64(lo)
	return s[lo]*(1-f) + s[hi]*f
}

func percentile(vals []float64, p float64) float64 {
	cp := make([]float64, len(vals))
	copy(cp, vals)
	sort.Float64s(cp)
	return percentileSorted(cp, p)
}

func polyArea(pts []Pt) float64 {
	n := len(pts)
	if n < 3 {
		return 0
	}
	sum := 0.0
	j := n - 1
	for i := 0; i < n; i++ {
		sum += pts[j].X*pts[i].Y - pts[i].X*pts[j].Y
		j = i
	}
	return 0.5 * math.Abs(sum)
}

// ---------------------------------------------------------------------------
// Decode gray4 + trim to TRIM_PAD=8
// ---------------------------------------------------------------------------

func decodeAndTrim(w, h int, data []byte) ([]uint8, int, int) {
	stride := (w + 3) >> 2
	minX, minY := w, h
	maxX, maxY := -1, -1
	full := make([]uint8, w*h)
	for y := 0; y < h; y++ {
		rowOff := y * stride
		dstOff := y * w
		for x := 0; x < w; x++ {
			b := data[rowOff+(x>>2)]
			shift := uint(6 - (x&3)*2)
			g := lutGray4[(b>>shift)&3]
			full[dstOff+x] = g
			if g < 245 {
				if x < minX {
					minX = x
				}
				if x > maxX {
					maxX = x
				}
				if y < minY {
					minY = y
				}
				if y > maxY {
					maxY = y
				}
			}
		}
	}
	if maxX < minX || maxY < minY {
		return full, w, h
	}
	cw := maxX - minX + 1
	ch := maxY - minY + 1
	tw := cw + 2*trimPad
	th := ch + 2*trimPad
	out := make([]uint8, tw*th)
	for i := range out {
		out[i] = 255
	}
	for y := 0; y < ch; y++ {
		src := (minY+y)*w + minX
		dst := (trimPad+y)*tw + trimPad
		copy(out[dst:dst+cw], full[src:src+cw])
	}
	return out, tw, th
}

// ---------------------------------------------------------------------------
// Bilinear grid_mode=True upsampling + separable Gaussian blur (cval=255)
// ---------------------------------------------------------------------------

func upsampleBilinearGridConstant(src []float64, w, h int, factor int) ([]float64, int, int) {
	ow := w * factor
	oh := h * factor
	out := make([]float64, ow*oh)
	invF := 1.0 / float64(factor)

	sample := func(x, y int) float64 {
		if x < 0 || x >= w || y < 0 || y >= h {
			return 255.0
		}
		return src[y*w+x]
	}

	for oy := 0; oy < oh; oy++ {
		sy := (float64(oy)+0.5)*invF - 0.5
		y0 := int(math.Floor(sy))
		fy := sy - float64(y0)
		wy0 := 1.0 - fy
		rowOff := oy * ow
		for ox := 0; ox < ow; ox++ {
			sx := (float64(ox)+0.5)*invF - 0.5
			x0 := int(math.Floor(sx))
			fx := sx - float64(x0)
			wx0 := 1.0 - fx
			v00 := sample(x0, y0)
			v10 := sample(x0+1, y0)
			v01 := sample(x0, y0+1)
			v11 := sample(x0+1, y0+1)
			top := v00*wx0 + v10*fx
			bot := v01*wx0 + v11*fx
			out[rowOff+ox] = top*wy0 + bot*fy
		}
	}
	return out, ow, oh
}

func gaussianKernel1D(sigma float64) []float64 {
	r := int(math.Ceil(4.0 * sigma))
	k := make([]float64, 2*r+1)
	sum := 0.0
	inv2s2 := 1.0 / (2.0 * sigma * sigma)
	for i := -r; i <= r; i++ {
		v := math.Exp(-float64(i*i) * inv2s2)
		k[i+r] = v
		sum += v
	}
	for i := range k {
		k[i] /= sum
	}
	return k
}

var (
	kernText = gaussianKernel1D(0.95)
	kernBond = gaussianKernel1D(1.00)
)

func gaussianBlurConst255(src []float64, w, h int, k []float64) []float64 {
	r := len(k) / 2
	tmp := make([]float64, w*h)
	// Horizontal pass
	for y := 0; y < h; y++ {
		row := y * w
		for x := 0; x < w; x++ {
			s := 0.0
			for d := -r; d <= r; d++ {
				xx := x + d
				var val float64
				if xx < 0 || xx >= w {
					val = 255.0
				} else {
					val = src[row+xx]
				}
				s += val * k[d+r]
			}
			tmp[row+x] = s
		}
	}
	// Vertical pass
	out := make([]float64, w*h)
	for y := 0; y < h; y++ {
		row := y * w
		for x := 0; x < w; x++ {
			s := 0.0
			for d := -r; d <= r; d++ {
				yy := y + d
				var val float64
				if yy < 0 || yy >= h {
					val = 255.0
				} else {
					val = tmp[yy*w+x]
				}
				s += val * k[d+r]
			}
			out[row+x] = s
		}
	}
	return out
}

// ---------------------------------------------------------------------------
// 8-connected component labeling
// ---------------------------------------------------------------------------

type BBox struct{ X0, Y0, X1, Y1 int }

func labelCC8(gray []uint8, w, h int, thresh uint8) ([]int32, []BBox) {
	lbl := make([]int32, w*h)
	boxes := []BBox{{}} // 1-indexed
	q := make([]int, 0, 256)
	dirs := [8][2]int{{-1, -1}, {0, -1}, {1, -1}, {-1, 0}, {1, 0}, {-1, 1}, {0, 1}, {1, 1}}
	var curID int32

	for y := 0; y < h; y++ {
		for x := 0; x < w; x++ {
			idx := y*w + x
			if lbl[idx] != 0 || gray[idx] >= thresh {
				continue
			}
			curID++
			lbl[idx] = curID
			q = q[:0]
			q = append(q, idx)
			bb := BBox{x, y, x + 1, y + 1}
			for head := 0; head < len(q); head++ {
				p := q[head]
				px := p % w
				py := p / w
				if px < bb.X0 {
					bb.X0 = px
				}
				if px+1 > bb.X1 {
					bb.X1 = px + 1
				}
				if py < bb.Y0 {
					bb.Y0 = py
				}
				if py+1 > bb.Y1 {
					bb.Y1 = py + 1
				}
				for _, d := range dirs {
					nx, ny := px+d[0], py+d[1]
					if nx >= 0 && nx < w && ny >= 0 && ny < h {
						ni := ny*w + nx
						if lbl[ni] == 0 && gray[ni] < thresh {
							lbl[ni] = curID
							q = append(q, ni)
						}
					}
				}
			}
			boxes = append(boxes, bb)
		}
	}
	return lbl, boxes
}

// ---------------------------------------------------------------------------
// Marching Squares (exact closed-loop contour extractor)
// ---------------------------------------------------------------------------

type ptKey struct{ x, y int32 }

func qkey(p Pt) ptKey {
	return ptKey{int32(math.Round(p.X * 1024)), int32(math.Round(p.Y * 1024))}
}

func interpEdge(x0, y0, v0, x1, y1, v1, iso float64) Pt {
	dv := v1 - v0
	t := 0.5
	if math.Abs(dv) > 1e-9 {
		t = (iso - v0) / dv
		if t < 0 {
			t = 0
		} else if t > 1 {
			t = 1
		}
	}
	return Pt{x0 + t*(x1-x0), y0 + t*(y1-y0)}
}

func findContours(field []float64, w, h int, iso float64) [][]Pt {
	type seg struct{ a, b Pt }
	segs := make([]seg, 0, w+h)

	addSeg := func(a, b Pt) {
		if math.Abs(a.X-b.X) < 1e-6 && math.Abs(a.Y-b.Y) < 1e-6 {
			return
		}
		segs = append(segs, seg{a, b})
	}

	// Because our images are padded with 255.0 on all borders, iso=127.5 contours are closed.
	for y := 0; y < h-1; y++ {
		r0 := y * w
		r1 := (y + 1) * w
		fy := float64(y)
		for x := 0; x < w-1; x++ {
			v0 := field[r0+x]     // top-left
			v1 := field[r0+x+1]   // top-right
			v2 := field[r1+x+1]   // bottom-right
			v3 := field[r1+x]     // bottom-left
			mask := 0
			if v0 < iso {
				mask |= 8
			}
			if v1 < iso {
				mask |= 4
			}
			if v2 < iso {
				mask |= 2
			}
			if v3 < iso {
				mask |= 1
			}
			if mask == 0 || mask == 15 {
				continue
			}
			fx := float64(x)
			top := func() Pt { return interpEdge(fx, fy, v0, fx+1, fy, v1, iso) }
			right := func() Pt { return interpEdge(fx+1, fy, v1, fx+1, fy+1, v2, iso) }
			bot := func() Pt { return interpEdge(fx, fy+1, v3, fx+1, fy+1, v2, iso) }
			left := func() Pt { return interpEdge(fx, fy, v0, fx, fy+1, v3, iso) }

			// Winding keeps dark ink (< iso) on the consistent side.
			switch mask {
			case 1:
				addSeg(left(), bot())
			case 2:
				addSeg(bot(), right())
			case 3:
				addSeg(left(), right())
			case 4:
				addSeg(right(), top())
			case 5:
				avg := 0.25 * (v0 + v1 + v2 + v3)
				if avg < iso {
					addSeg(left(), top())
					addSeg(bot(), right())
				} else {
					addSeg(left(), bot())
					addSeg(right(), top())
				}
			case 6:
				addSeg(bot(), top())
			case 7:
				addSeg(left(), top())
			case 8:
				addSeg(top(), left())
			case 9:
				addSeg(top(), bot())
			case 10:
				avg := 0.25 * (v0 + v1 + v2 + v3)
				if avg < iso {
					addSeg(top(), right())
					addSeg(bot(), left())
				} else {
					addSeg(top(), left())
					addSeg(bot(), right())
				}
			case 11:
				addSeg(top(), right())
			case 12:
				addSeg(right(), left())
			case 13:
				addSeg(right(), bot())
			case 14:
				addSeg(bot(), left())
			}
		}
	}

	if len(segs) == 0 {
		return nil
	}

	// Build directed adjacency map startKey -> slice of seg indices
	starts := make(map[ptKey][]int, len(segs))
	for i, s := range segs {
		k := qkey(s.a)
		starts[k] = append(starts[k], i)
	}
	used := make([]bool, len(segs))
	var loops [][]Pt

	for i := range segs {
		if used[i] {
			continue
		}
		used[i] = true
		loop := make([]Pt, 0, 64)
		loop = append(loop, segs[i].a)
		cur := segs[i].b
		startK := qkey(segs[i].a)
		for {
			ck := qkey(cur)
			if ck == startK {
				break
			}
			cands := starts[ck]
			nextIdx := -1
			for _, ci := range cands {
				if !used[ci] {
					nextIdx = ci
					break
				}
			}
			if nextIdx < 0 {
				break
			}
			used[nextIdx] = true
			loop = append(loop, segs[nextIdx].a)
			cur = segs[nextIdx].b
		}
		if len(loop) >= 6 {
			loops = append(loops, loop)
		}
	}
	return loops
}

// ---------------------------------------------------------------------------
// Corner detection, RDP, G1 cubic Bezier, TLS lines & error-bounded corners
// ---------------------------------------------------------------------------

func maxChordDist(pts []Pt) (float64, int) {
	n := len(pts)
	if n <= 2 {
		return 0, 0
	}
	a, b := pts[0], pts[n-1]
	abx, aby := b.X-a.X, b.Y-a.Y
	l2 := abx*abx + aby*aby
	bestD2 := 0.0
	bestI := 0
	if l2 < 1e-9 {
		for i, p := range pts {
			dx, dy := p.X-a.X, p.Y-a.Y
			d2 := dx*dx + dy*dy
			if d2 > bestD2 {
				bestD2 = d2
				bestI = i
			}
		}
	} else {
		invL2 := 1.0 / l2
		for i, p := range pts {
			t := ((p.X-a.X)*abx + (p.Y-a.Y)*aby) * invL2
			if t < 0 {
				t = 0
			} else if t > 1 {
				t = 1
			}
			dx := p.X - (a.X + t*abx)
			dy := p.Y - (a.Y + t*aby)
			d2 := dx*dx + dy*dy
			if d2 > bestD2 {
				bestD2 = d2
				bestI = i
			}
		}
	}
	return math.Sqrt(bestD2), bestI
}

func maxDistToSegment(pts []Pt, a, b Pt) float64 {
	abx, aby := b.X-a.X, b.Y-a.Y
	l2 := abx*abx + aby*aby
	bestD2 := 0.0
	if l2 < 1e-9 {
		for _, p := range pts {
			dx, dy := p.X-a.X, p.Y-a.Y
			if d2 := dx*dx + dy*dy; d2 > bestD2 {
				bestD2 = d2
			}
		}
		return math.Sqrt(bestD2)
	}
	invL2 := 1.0 / l2
	for _, p := range pts {
		t := ((p.X-a.X)*abx + (p.Y-a.Y)*aby) * invL2
		if t < 0 {
			t = 0
		} else if t > 1 {
			t = 1
		}
		dx := p.X - (a.X + t*abx)
		dy := p.Y - (a.Y + t*aby)
		if d2 := dx*dx + dy*dy; d2 > bestD2 {
			bestD2 = d2
		}
	}
	return math.Sqrt(bestD2)
}

func detectCorners(pts []Pt, k int, angleDeg float64, minSep int) ([]int, bool) {
	n := len(pts)
	if n < 2*k+2 {
		return []int{0}, true
	}
	cosThr := math.Cos(angleDeg * math.Pi / 180.0)
	angles := make([]float64, n)
	for i := 0; i < n; i++ {
		pr := pts[(i-k+n)%n]
		cu := pts[i]
		nx := pts[(i+k)%n]
		v1x, v1y := cu.X-pr.X, cu.Y-pr.Y
		v2x, v2y := nx.X-cu.X, nx.Y-cu.Y
		l1 := math.Hypot(v1x, v1y)
		l2 := math.Hypot(v2x, v2y)
		if l1 < 1e-6 || l2 < 1e-6 {
			continue
		}
		c := clampF((v1x*v2x+v1y*v2y)/(l1*l2), -1.0, 1.0)
		if c < cosThr {
			angles[i] = math.Acos(c)
		}
	}

	var peaks []int
	for i := 0; i < n; i++ {
		ai := angles[i]
		if ai <= 0 {
			continue
		}
		isMax := true
		for d := 1; d <= minSep; d++ {
			if angles[(i-d+n)%n] > ai || angles[(i+d)%n] >= ai {
				isMax = false
				break
			}
		}
		if isMax {
			peaks = append(peaks, i)
		}
	}

	if len(peaks) == 0 {
		iMinX, iMaxX, iMinY, iMaxY := 0, 0, 0, 0
		for i := 1; i < n; i++ {
			if pts[i].X < pts[iMinX].X {
				iMinX = i
			}
			if pts[i].X > pts[iMaxX].X {
				iMaxX = i
			}
			if pts[i].Y < pts[iMinY].Y {
				iMinY = i
			}
			if pts[i].Y > pts[iMaxY].Y {
				iMaxY = i
			}
		}
		raw := []int{iMinX, iMaxX, iMinY, iMaxY}
		sort.Ints(raw)
		var filtered []int
		for _, idx := range raw {
			if len(filtered) > 0 && idx == filtered[len(filtered)-1] {
				continue
			}
			if len(filtered) == 0 || (idx-filtered[len(filtered)-1] >= minSep && (n-idx+filtered[0]) >= minSep) {
				filtered = append(filtered, idx)
			}
		}
		if len(filtered) < 2 {
			if iMinX < iMaxX {
				filtered = []int{iMinX, iMaxX}
			} else if iMaxX < iMinX {
				filtered = []int{iMaxX, iMinX}
			} else {
				filtered = []int{0, n / 2}
			}
		}
		return filtered, true
	}
	return peaks, false
}

func chordParams(pts []Pt) []float64 {
	n := len(pts)
	u := make([]float64, n)
	total := 0.0
	for i := 1; i < n; i++ {
		total += dist(pts[i], pts[i-1])
		u[i] = total
	}
	if total > 1e-9 {
		inv := 1.0 / total
		for i := 1; i < n; i++ {
			u[i] *= inv
		}
	} else {
		inv := 1.0 / float64(n-1)
		for i := 1; i < n; i++ {
			u[i] = float64(i) * inv
		}
	}
	return u
}

func fitCubicSingle(pts []Pt, u []float64, t1, t2 Pt) (Pt, Pt, Pt, Pt) {
	n := len(pts)
	p0, p3 := pts[0], pts[n-1]
	c00, c01, c11, x0, x1 := 0.0, 0.0, 0.0, 0.0, 0.0
	for i := 0; i < n; i++ {
		ui := u[i]
		mt := 1.0 - ui
		mt2 := mt * mt
		u2 := ui * ui
		b0 := mt2 * mt
		b1 := 3.0 * mt2 * ui
		b2 := 3.0 * mt * u2
		b3 := u2 * ui
		a1x, a1y := t1.X*b1, t1.Y*b1
		a2x, a2y := t2.X*b2, t2.Y*b2
		c00 += a1x*a1x + a1y*a1y
		c01 += a1x*a2x + a1y*a2y
		c11 += a2x*a2x + a2y*a2y
		rx := pts[i].X - ((b0+b1)*p0.X + (b2+b3)*p3.X)
		ry := pts[i].Y - ((b0+b1)*p0.Y + (b2+b3)*p3.Y)
		x0 += a1x*rx + a1y*ry
		x1 += a2x*rx + a2y*ry
	}
	det := c00*c11 - c01*c01
	var al, ar float64
	if math.Abs(det) > 1e-8 {
		al = (x0*c11 - x1*c01) / det
		ar = (c00*x1 - c01*x0) / det
	}
	segLen := dist(p0, p3)
	eps := 1e-4 * segLen
	if al < eps || ar < eps || al > segLen*1.5 || ar > segLen*1.5 {
		d := math.Max(segLen/3.0, 1e-4)
		al, ar = d, d
	}
	return p0, Pt{p0.X + t1.X*al, p0.Y + t1.Y*al}, Pt{p3.X + t2.X*ar, p3.Y + t2.Y*ar}, p3
}

func fitSegmentG1(pts []Pt, lineTol, bezierTol float64, hasT1 bool, t1 Pt, hasT2 bool, t2 Pt, tanK, depth, maxDepth int, out *[]Op) {
	n := len(pts)
	if n <= 2 {
		*out = append(*out, Op{Kind: 'L', P3: pts[n-1]})
		return
	}
	dMax, _ := maxChordDist(pts)
	if dMax <= lineTol {
		chord := unit(Pt{pts[n-1].X - pts[0].X, pts[n-1].Y - pts[0].Y})
		ok1 := !hasT1 || dot(t1, chord) >= 0.96
		ok2 := !hasT2 || dot(t2, Pt{-chord.X, -chord.Y}) >= 0.96
		if ok1 && ok2 {
			*out = append(*out, Op{Kind: 'L', P3: pts[n-1]})
			return
		}
	}

	kt := tanK
	if kt >= n {
		kt = n - 1
	}
	tStart := t1
	if !hasT1 {
		tStart = unit(Pt{pts[kt].X - pts[0].X, pts[kt].Y - pts[0].Y})
	}
	tEnd := t2
	if !hasT2 {
		tEnd = unit(Pt{pts[n-1-kt].X - pts[n-1].X, pts[n-1-kt].Y - pts[n-1].Y})
	}

	u := chordParams(pts)
	p0, p1, p2, p3 := fitCubicSingle(pts, u, tStart, tEnd)
	maxE2 := 0.0
	split := n / 2
	for i := 0; i < n; i++ {
		ui := u[i]
		mt := 1.0 - ui
		mt2 := mt * mt
		u2 := ui * ui
		ex := mt2*mt*p0.X + 3*mt2*ui*p1.X + 3*mt*u2*p2.X + u2*ui*p3.X
		ey := mt2*mt*p0.Y + 3*mt2*ui*p1.Y + 3*mt*u2*p2.Y + u2*ui*p3.Y
		dx, dy := ex-pts[i].X, ey-pts[i].Y
		if e2 := dx*dx + dy*dy; e2 > maxE2 {
			maxE2 = e2
			split = i
		}
	}
	if math.Sqrt(maxE2) <= bezierTol || depth >= maxDepth || n <= 5 {
		*out = append(*out, Op{Kind: 'C', P1: p1, P2: p2, P3: p3})
		return
	}
	if split <= 2 || split >= n-3 {
		split = n / 2
	}
	km := tanK
	if km > split {
		km = split
	}
	if km > n-1-split {
		km = n - 1 - split
	}
	tMid := unit(Pt{pts[split+km].X - pts[split-km].X, pts[split+km].Y - pts[split-km].Y})
	fitSegmentG1(pts[:split+1], lineTol, bezierTol, true, tStart, true, Pt{-tMid.X, -tMid.Y}, tanK, depth+1, maxDepth, out)
	fitSegmentG1(pts[split:], lineTol, bezierTol, true, tMid, true, tEnd, tanK, depth+1, maxDepth, out)
}

func rdpIndices(pts []Pt, tol float64, a, b int, keep []bool) {
	if b <= a+1 {
		return
	}
	pa, pb := pts[a], pts[b]
	abx, aby := pb.X-pa.X, pb.Y-pa.Y
	l2 := abx*abx + aby*aby
	maxD2 := -1.0
	idx := a
	for i := a + 1; i < b; i++ {
		var d2 float64
		if l2 < 1e-9 {
			dx, dy := pts[i].X-pa.X, pts[i].Y-pa.Y
			d2 = dx*dx + dy*dy
		} else {
			t := clampF(((pts[i].X-pa.X)*abx+(pts[i].Y-pa.Y)*aby)/l2, 0, 1)
			dx := pts[i].X - (pa.X + t*abx)
			dy := pts[i].Y - (pa.Y + t*aby)
			d2 = dx*dx + dy*dy
		}
		if d2 > maxD2 {
			maxD2 = d2
			idx = i
		}
	}
	if maxD2 > tol*tol {
		keep[idx] = true
		rdpIndices(pts, tol, a, idx, keep)
		rdpIndices(pts, tol, idx, b, keep)
	}
}

func splitShallowBends(seg []Pt, lineTol, rdpTol float64) [][]Pt {
	n := len(seg)
	if n < 10 {
		return [][]Pt{seg}
	}
	if d, _ := maxChordDist(seg); d <= lineTol {
		return [][]Pt{seg}
	}
	keep := make([]bool, n)
	keep[0] = true
	keep[n-1] = true
	rdpIndices(seg, rdpTol, 0, n-1, keep)
	var vIdx []int
	for i := 0; i < n; i++ {
		if keep[i] {
			vIdx = append(vIdx, i)
		}
	}
	if len(vIdx) <= 2 {
		return [][]Pt{seg}
	}
	type subSpan struct {
		pts      []Pt
		straight bool
	}
	var spans []subSpan
	for k := 0; k < len(vIdx)-1; k++ {
		a, b := vIdx[k], vIdx[k+1]
		sub := seg[a : b+1]
		subLen := dist(sub[0], sub[len(sub)-1])
		subD, _ := maxChordDist(sub)
		isStr := subD <= 0.45 && subLen >= 4.5
		if !isStr && len(spans) > 0 && !spans[len(spans)-1].straight {
			merged := make([]Pt, 0, len(spans[len(spans)-1].pts)+len(sub)-1)
			merged = append(merged, spans[len(spans)-1].pts...)
			merged = append(merged, sub[1:]...)
			spans[len(spans)-1].pts = merged
		} else {
			spans = append(spans, subSpan{sub, isStr})
		}
	}
	out := make([][]Pt, len(spans))
	for i, s := range spans {
		out[i] = s.pts
	}
	return out
}

type Line struct {
	P  Pt
	D  Pt
	OK bool
}

func fitTLSLine(pts []Pt, hvSnapDeg float64) Line {
	n := len(pts)
	if n < 6 {
		return Line{}
	}
	trim := 0
	if n >= 12 {
		trim = 2
	} else if n >= 8 {
		trim = 1
	}
	core := pts[trim : n-trim]
	if len(core) < 4 {
		core = pts
	}
	mx, my := 0.0, 0.0
	for _, p := range core {
		mx += p.X
		my += p.Y
	}
	inv := 1.0 / float64(len(core))
	mx *= inv
	my *= inv
	sxx, syy, sxy := 0.0, 0.0, 0.0
	for _, p := range core {
		cx, cy := p.X-mx, p.Y-my
		sxx += cx * cx
		syy += cy * cy
		sxy += cx * cy
	}
	theta := 0.5 * math.Atan2(2.0*sxy, sxx-syy)
	dx, dy := math.Cos(theta), math.Sin(theta)
	if dx*(pts[n-1].X-pts[0].X)+dy*(pts[n-1].Y-pts[0].Y) < 0 {
		dx, dy = -dx, -dy
	}
	if hvSnapDeg > 0 {
		sThr := math.Sin(hvSnapDeg * math.Pi / 180.0)
		if math.Abs(dy) <= sThr {
			if dx >= 0 {
				dx, dy = 1, 0
			} else {
				dx, dy = -1, 0
			}
		} else if math.Abs(dx) <= sThr {
			if dy >= 0 {
				dx, dy = 0, 1
			} else {
				dx, dy = 0, -1
			}
		}
	}
	return Line{Pt{mx, my}, Pt{dx, dy}, true}
}

func intersectLines(l1, l2 Line) (Pt, bool) {
	denom := l1.D.X*l2.D.Y - l1.D.Y*l2.D.X
	if math.Abs(denom) < 0.2079 { // sin(12 deg)
		return Pt{}, false
	}
	t := ((l2.P.X-l1.P.X)*l2.D.Y - (l2.P.Y-l1.P.Y)*l2.D.X) / denom
	return Pt{l1.P.X + t*l1.D.X, l1.P.Y + t*l1.D.Y}, true
}

func simplifyStraightMerge(ops []Op, start Pt, collinTol float64) []Op {
	if len(ops) < 2 {
		return ops
	}
	out := make([]Op, 0, len(ops))
	for _, op := range ops {
		if op.Kind == 'L' && len(out) > 0 && out[len(out)-1].Kind == 'L' {
			prevEnd := out[len(out)-1].P3
			var prevStart Pt
			if len(out) == 1 {
				prevStart = start
			} else {
				prevStart = out[len(out)-2].P3
			}
			d, _ := maxChordDist([]Pt{prevStart, prevEnd, op.P3})
			if d <= collinTol {
				out[len(out)-1].P3 = op.P3
				continue
			}
		}
		out = append(out, op)
	}
	return out
}

func refineClosedSpans(
	spans [][]Pt,
	lineTol, bezierTol, tlsMinLen, maxCornerShift, projShift, collapseLen, hvSnapDeg float64,
	enableParallelCaps bool,
	smoothTans []Pt,
	hasSmooth []bool,
	tanK int,
	errBound float64,
	maxDepth int,
) (Pt, []Op) {
	m := len(spans)
	isStr := make([]bool, m)
	segLens := make([]float64, m)
	tls := make([]Line, m)

	for i, seg := range spans {
		sl := dist(seg[0], seg[len(seg)-1])
		segLens[i] = sl
		dm, _ := maxChordDist(seg)
		isStr[i] = dm <= lineTol
		if isStr[i] && len(seg) >= 6 && sl >= tlsMinLen {
			tls[i] = fitTLSLine(seg, hvSnapDeg)
		}
	}

	if enableParallelCaps && m >= 4 {
		for i := 0; i < m; i++ {
			if segLens[i] < 1.3 || segLens[i] > 6.2 {
				continue
			}
			if dm, _ := maxChordDist(spans[i]); dm > 0.45 {
				continue
			}
			pi := (i - 1 + m) % m
			ni := (i + 1) % m
			if !tls[pi].OK || !tls[ni].OK {
				continue
			}
			dp, dn := tls[pi].D, tls[ni].D
			if dot(dp, dn) < -0.996 {
				dAvg := unit(Pt{segLens[pi]*dp.X - segLens[ni]*dn.X, segLens[pi]*dp.Y - segLens[ni]*dn.Y})
				nPerp := Pt{-dAvg.Y, dAvg.X}
				sep := math.Abs((tls[ni].P.X-tls[pi].P.X)*nPerp.X + (tls[ni].P.Y-tls[pi].P.Y)*nPerp.Y)
				if sep >= 1.5 && sep <= 6.8 {
					tls[pi].D = dAvg
					tls[ni].D = Pt{-dAvg.X, -dAvg.Y}
					cm := Pt{}
					for _, p := range spans[i] {
						cm.X += p.X
						cm.Y += p.Y
					}
					cm.X /= float64(len(spans[i]))
					cm.Y /= float64(len(spans[i]))
					cd := nPerp
					if dot(Pt{spans[i][len(spans[i])-1].X - spans[i][0].X, spans[i][len(spans[i])-1].Y - spans[i][0].Y}, nPerp) < 0 {
						cd = Pt{-nPerp.X, -nPerp.Y}
					}
					tls[i] = Line{cm, cd, true}
					isStr[i] = true
				}
			}
		}
	}

	origC := make([]Pt, m)
	corners := make([]Pt, m)
	for i := 0; i < m; i++ {
		origC[i] = spans[i][0]
		corners[i] = origC[i]
	}

	for i := 0; i < m; i++ {
		pi := (i - 1 + m) % m
		lp, lc := tls[pi], tls[i]
		var cand Pt
		hasCand := false
		if lp.OK && lc.OK {
			if ip, ok := intersectLines(lp, lc); ok {
				minL := segLens[pi]
				if segLens[i] < minL {
					minL = segLens[i]
				}
				lim := maxCornerShift
				if alt := 0.30*minL + 0.25; alt < lim {
					lim = alt
				}
				if dist(ip, origC[i]) <= lim {
					cand, hasCand = ip, true
				}
			}
		} else if lp.OK && !isStr[i] {
			projDot := (origC[i].X-lp.P.X)*lp.D.X + (origC[i].Y-lp.P.Y)*lp.D.Y
			pr := Pt{lp.P.X + projDot*lp.D.X, lp.P.Y + projDot*lp.D.Y}
			if dist(pr, origC[i]) <= projShift {
				cand, hasCand = pr, true
			}
		} else if lc.OK && !isStr[pi] {
			projDot := (origC[i].X-lc.P.X)*lc.D.X + (origC[i].Y-lc.P.Y)*lc.D.Y
			pr := Pt{lc.P.X + projDot*lc.D.X, lc.P.Y + projDot*lc.D.Y}
			if dist(pr, origC[i]) <= projShift {
				cand, hasCand = pr, true
			}
		}

		if hasCand {
			ok := true
			if isStr[pi] {
				dn := maxDistToSegment(spans[pi], corners[pi], cand)
				do := maxDistToSegment(spans[pi], corners[pi], origC[i])
				if dn > math.Max(errBound, do+0.12) {
					ok = false
				}
			}
			if ok && isStr[i] {
				nc := origC[(i+1)%m]
				dn := maxDistToSegment(spans[i], cand, nc)
				do := maxDistToSegment(spans[i], origC[i], nc)
				if dn > math.Max(errBound, do+0.12) {
					ok = false
				}
			}
			if ok {
				corners[i] = cand
			}
		}
	}

	ops := make([]Op, 0, m*2)
	for i := 0; i < m; i++ {
		ps := corners[i]
		pe := corners[(i+1)%m]
		if isStr[i] {
			core := spans[i]
			if len(core) >= 8 {
				core = core[2 : len(core)-2]
			}
			if maxDistToSegment(core, ps, pe) <= errBound {
				ops = append(ops, Op{Kind: 'L', P3: pe})
			} else {
				cp := make([]Pt, len(spans[i]))
				copy(cp, spans[i])
				cp[0] = ps
				cp[len(cp)-1] = pe
				fitSegmentG1(cp, math.Min(0.25, lineTol*0.5), math.Min(0.18, bezierTol*0.6), false, Pt{}, false, Pt{}, tanK, 0, maxDepth, &ops)
			}
		} else {
			cp := make([]Pt, len(spans[i]))
			copy(cp, spans[i])
			cp[0] = ps
			cp[len(cp)-1] = pe
			var h1, h2 bool
			var t1, t2 Pt
			if hasSmooth != nil {
				ni := (i + 1) % m
				if hasSmooth[i] {
					h1, t1 = true, smoothTans[i]
				}
				if hasSmooth[ni] {
					h2, t2 = true, Pt{-smoothTans[ni].X, -smoothTans[ni].Y}
				}
			}
			fitSegmentG1(cp, lineTol, bezierTol, h1, t1, h2, t2, tanK, 0, maxDepth, &ops)
		}
	}

	start := corners[0]
	cleaned := make([]Op, 0, len(ops))
	cur := start
	for _, op := range ops {
		if op.Kind == 'L' && dist(cur, op.P3) < collapseLen && len(ops) > 3 && len(cleaned) > 0 {
			cleaned[len(cleaned)-1].P3 = op.P3
			cur = op.P3
			continue
		}
		cleaned = append(cleaned, op)
		cur = op.P3
	}
	collinTol := 0.18
	if alt := lineTol * 0.4; alt < collinTol {
		collinTol = alt
	}
	return start, simplifyStraightMerge(cleaned, start, collinTol)
}

// ---------------------------------------------------------------------------
// Regime A: Convex hull solidity + parallel hash-wedge clustering
// ---------------------------------------------------------------------------

func crossPt(o, a, b Pt) float64 {
	return (a.X-o.X)*(b.Y-o.Y) - (a.Y-o.Y)*(b.X-o.X)
}

func contourSolidity(pts []Pt, area float64) float64 {
	if len(pts) < 4 || area <= 0 {
		return 1.0
	}
	s := make([]Pt, len(pts))
	copy(s, pts)
	sort.Slice(s, func(i, j int) bool {
		if s[i].X != s[j].X {
			return s[i].X < s[j].X
		}
		return s[i].Y < s[j].Y
	})
	lower := make([]Pt, 0, len(s))
	for _, p := range s {
		for len(lower) >= 2 && crossPt(lower[len(lower)-2], lower[len(lower)-1], p) <= 0 {
			lower = lower[:len(lower)-1]
		}
		lower = append(lower, p)
	}
	upper := make([]Pt, 0, len(s))
	for i := len(s) - 1; i >= 0; i-- {
		p := s[i]
		for len(upper) >= 2 && crossPt(upper[len(upper)-2], upper[len(upper)-1], p) <= 0 {
			upper = upper[:len(upper)-1]
		}
		upper = append(upper, p)
	}
	hull := append(lower[:len(lower)-1], upper[:len(upper)-1]...)
	if len(hull) < 3 {
		return 1.0
	}
	ha := polyArea(hull)
	if ha < 1e-6 {
		return 1.0
	}
	return area / ha
}

func rectFromAxes(pts []Pt, uAxis Pt, forcedThick float64, useForced bool, centerOverride *Pt) (Pt, []Op) {
	vAxis := Pt{-uAxis.Y, uAxis.X}
	var meanP Pt
	if centerOverride != nil {
		meanP = *centerOverride
	} else {
		for _, p := range pts {
			meanP.X += p.X
			meanP.Y += p.Y
		}
		inv := 1.0 / float64(len(pts))
		meanP.X *= inv
		meanP.Y *= inv
	}
	pu := make([]float64, len(pts))
	pv := make([]float64, len(pts))
	for i, p := range pts {
		rx, ry := p.X-meanP.X, p.Y-meanP.Y
		pu[i] = rx*uAxis.X + ry*uAxis.Y
		pv[i] = rx*vAxis.X + ry*vAxis.Y
	}
	sort.Float64s(pu)
	sort.Float64s(pv)
	u0 := percentileSorted(pu, 2.5)
	u1 := percentileSorted(pu, 97.5)
	var v0, v1 float64
	if useForced {
		vm := percentileSorted(pv, 50.0)
		v0 = vm - 0.5*forcedThick
		v1 = vm + 0.5*forcedThick
	} else {
		v0 = percentileSorted(pv, 3.5)
		v1 = percentileSorted(pv, 96.5)
	}
	c0 := Pt{meanP.X + u0*uAxis.X + v0*vAxis.X, meanP.Y + u0*uAxis.Y + v0*vAxis.Y}
	c1 := Pt{meanP.X + u1*uAxis.X + v0*vAxis.X, meanP.Y + u1*uAxis.Y + v0*vAxis.Y}
	c2 := Pt{meanP.X + u1*uAxis.X + v1*vAxis.X, meanP.Y + u1*uAxis.Y + v1*vAxis.Y}
	c3 := Pt{meanP.X + u0*uAxis.X + v1*vAxis.X, meanP.Y + u0*uAxis.Y + v1*vAxis.Y}
	return c0, []Op{{Kind: 'L', P3: c1}, {Kind: 'L', P3: c2}, {Kind: 'L', P3: c3}}
}

type FittedPoly struct {
	Start Pt
	Ops   []Op
}

func clusterHashWedges(cands []HashCand) map[int]FittedPoly {
	n := len(cands)
	if n == 0 {
		return nil
	}
	adj := make([][]int, n)
	cosAng := math.Cos(20.0 * math.Pi / 180.0)
	for i := 0; i < n; i++ {
		a := cands[i]
		for j := i + 1; j < n; j++ {
			b := cands[j]
			dx, dy := b.Center.X-a.Center.X, b.Center.Y-a.Center.Y
			d := math.Hypot(dx, dy)
			if d < 3.2 || d > 19.0 {
				continue
			}
			ud := Pt{dx / d, dy / d}
			if a.Elongated && b.Elongated {
				du := dot(a.U, b.U)
				if math.Abs(du) < cosAng {
					continue
				}
				bu := b.U
				if du < 0 {
					bu = Pt{-bu.X, -bu.Y}
				}
				uAvg := unit(Pt{a.U.X + bu.X, a.U.Y + bu.Y})
				if math.Abs(dot(ud, uAvg)) > 0.48 {
					continue
				}
				adj[i] = append(adj[i], j)
				adj[j] = append(adj[j], i)
			} else if a.Elongated != b.Elongated {
				el, sh := a, b
				if !a.Elongated {
					el, sh = b, a
				}
				if d <= 12.5 && sh.Area <= 26.0 && math.Abs(dot(ud, el.U)) <= 0.42 {
					adj[i] = append(adj[i], j)
					adj[j] = append(adj[j], i)
				}
			}
		}
	}

	vis := make([]bool, n)
	out := make(map[int]FittedPoly)
	for i := 0; i < n; i++ {
		if vis[i] {
			continue
		}
		var comp []int
		stack := []int{i}
		vis[i] = true
		for len(stack) > 0 {
			cur := stack[len(stack)-1]
			stack = stack[:len(stack)-1]
			comp = append(comp, cur)
			for _, nb := range adj[cur] {
				if !vis[nb] {
					vis[nb] = true
					stack = append(stack, nb)
				}
			}
		}
		elCount := 0
		for _, k := range comp {
			if cands[k].Elongated {
				elCount++
			}
		}
		if len(comp) >= 3 && elCount >= 2 {
			sx, sy := 0.0, 0.0
			for _, k := range comp {
				m := cands[k]
				if m.Elongated {
					ang := 2.0 * math.Atan2(m.U.Y, m.U.X)
					sx += m.Maj * math.Cos(ang)
					sy += m.Maj * math.Sin(ang)
				}
			}
			theta := 0.5 * math.Atan2(sy, sx)
			uCons := Pt{math.Cos(theta), math.Sin(theta)}
			if math.Abs(uCons.Y) <= 0.0262 {
				uCons = Pt{1, 0}
			} else if math.Abs(uCons.X) <= 0.0262 {
				uCons = Pt{0, 1}
			}
			vCons := Pt{-uCons.Y, uCons.X}
			thicks := make([]float64, 0, elCount)
			for _, k := range comp {
				m := cands[k]
				if !m.Elongated {
					continue
				}
				pv := make([]float64, len(m.Pts))
				for pi, p := range m.Pts {
					pv[pi] = (p.X-m.Center.X)*vCons.X + (p.Y-m.Center.Y)*vCons.Y
				}
				sort.Float64s(pv)
				thicks = append(thicks, percentileSorted(pv, 96.5)-percentileSorted(pv, 3.5))
			}
			wCons := percentile(thicks, 50.0)

			var cMean Pt
			for _, k := range comp {
				cMean.X += cands[k].Center.X
				cMean.Y += cands[k].Center.Y
			}
			cMean.X /= float64(len(comp))
			cMean.Y /= float64(len(comp))
			sxx, syy, sxy := 0.0, 0.0, 0.0
			for _, k := range comp {
				cx, cy := cands[k].Center.X-cMean.X, cands[k].Center.Y-cMean.Y
				sxx += cx * cx
				syy += cy * cy
				sxy += cx * cy
			}
			aw := 0.5 * math.Atan2(2*sxy, sxx-syy)
			axisW := Pt{math.Cos(aw), math.Sin(aw)}
			axisN := Pt{-axisW.Y, axisW.X}
			maxDev := 0.0
			for _, k := range comp {
				d := math.Abs((cands[k].Center.X-cMean.X)*axisN.X + (cands[k].Center.Y-cMean.Y)*axisN.Y)
				if d > maxDev {
					maxDev = d
				}
			}
			useCL := maxDev <= 1.25
			for _, k := range comp {
				m := cands[k]
				cu := m.Center
				if useCL {
					pd := (cu.X-cMean.X)*axisW.X + (cu.Y-cMean.Y)*axisW.Y
					pr := Pt{cMean.X + pd*axisW.X, cMean.Y + pd*axisW.Y}
					if dist(pr, cu) <= 0.45 {
						cu = pr
					}
				}
				s, ops := rectFromAxes(m.Pts, uCons, wCons, true, &cu)
				out[m.Idx] = FittedPoly{s, ops}
			}
		} else {
			for _, k := range comp {
				m := cands[k]
				if m.Elongated && m.Area >= 6.0 && m.Sol >= 0.84 && m.Aspect >= 1.55 {
					u := m.U
					if math.Abs(u.Y) <= 0.0436 {
						u = Pt{1, 0}
					} else if math.Abs(u.X) <= 0.0436 {
						u = Pt{0, 1}
					}
					s, ops := rectFromAxes(m.Pts, u, 0, false, nil)
					out[m.Idx] = FittedPoly{s, ops}
				}
			}
		}
	}
	return out
}

// ---------------------------------------------------------------------------
// Drift-free compact relative SVG path formatter (1-decimal)
// ---------------------------------------------------------------------------

func r1(v float64) float64 {
	r := math.Round(v*10.0) / 10.0
	if r == 0 {
		return 0
	}
	return r
}

func appendFmt1(buf []byte, v float64) []byte {
	rv := r1(v)
	if rv == 0 {
		return append(buf, '0')
	}
	if rv == math.Trunc(rv) {
		return strconv.AppendInt(buf, int64(rv), 10)
	}
	return strconv.AppendFloat(buf, rv, 'f', 1, 64)
}

func emitSubpath(buf []byte, start Pt, ops []Op, penX, penY *float64) []byte {
	sx, sy := r1(start.X), r1(start.Y)
	buf = append(buf, 'm')
	buf = appendFmt1(buf, r1(sx-*penX))
	buf = append(buf, ',')
	buf = appendFmt1(buf, r1(sy-*penY))
	cx, cy := sx, sy
	for _, op := range ops {
		if op.Kind == 'L' {
			tx, ty := r1(op.P3.X), r1(op.P3.Y)
			dx, dy := r1(tx-cx), r1(ty-cy)
			if dx == 0 && dy == 0 {
				continue
			}
			if dy == 0 {
				buf = append(buf, 'h')
				buf = appendFmt1(buf, dx)
			} else if dx == 0 {
				buf = append(buf, 'v')
				buf = appendFmt1(buf, dy)
			} else {
				buf = append(buf, 'l')
				buf = appendFmt1(buf, dx)
				buf = append(buf, ',')
				buf = appendFmt1(buf, dy)
			}
			cx, cy = tx, ty
		} else {
			x1, y1 := r1(op.P1.X), r1(op.P1.Y)
			x2, y2 := r1(op.P2.X), r1(op.P2.Y)
			x3, y3 := r1(op.P3.X), r1(op.P3.Y)
			buf = append(buf, 'c')
			buf = appendFmt1(buf, r1(x1-cx))
			buf = append(buf, ',')
			buf = appendFmt1(buf, r1(y1-cy))
			buf = append(buf, ' ')
			buf = appendFmt1(buf, r1(x2-cx))
			buf = append(buf, ',')
			buf = appendFmt1(buf, r1(y2-cy))
			buf = append(buf, ' ')
			buf = appendFmt1(buf, r1(x3-cx))
			buf = append(buf, ',')
			buf = appendFmt1(buf, r1(y3-cy))
			cx, cy = x3, y3
		}
	}
	buf = append(buf, 'z')
	*penX, *penY = sx, sy
	return buf
}

// ---------------------------------------------------------------------------
// Full 3-regime vectorize
// ---------------------------------------------------------------------------

func vectorize(gray []uint8, w, h int) []byte {
	ccLbl, boxes := labelCC8(gray, w, h, 210)
	nCC := len(boxes) - 1
	if nCC <= 0 {
		return nil
	}

	var smallCIDs []int
	isSmall := make([]bool, nCC+1)
	hasLarge := false
	for cid := 1; cid <= nCC; cid++ {
		bb := boxes[cid]
		bh := bb.Y1 - bb.Y0
		bw := bb.X1 - bb.X0
		if bw < 52 && bh < 52 {
			smallCIDs = append(smallCIDs, cid)
			isSmall[cid] = true
		} else {
			hasLarge = true
		}
	}

	var textContours []ContourRec
	var bondContours []ContourRec
	ccContourCount := make(map[int]int)

	// 1. 3x cropped SDF for small letter/hash CCs
	for _, cid := range smallCIDs {
		bb := boxes[cid]
		x0 := bb.X0 - 3
		if x0 < 0 {
			x0 = 0
		}
		y0 := bb.Y0 - 3
		if y0 < 0 {
			y0 = 0
		}
		x1 := bb.X1 + 3
		if x1 > w {
			x1 = w
		}
		y1 := bb.Y1 + 3
		if y1 > h {
			y1 = h
		}
		cw, ch := x1-x0, y1-y0
		crop := make([]float64, cw*ch)
		for cy := 0; cy < ch; cy++ {
			srcRow := (y0+cy)*w + x0
			dstRow := cy * cw
			for cx := 0; cx < cw; cx++ {
				l := int(ccLbl[srcRow+cx])
				if l > 0 && l != cid {
					crop[dstRow+cx] = 255.0
				} else {
					crop[dstRow+cx] = float64(gray[srcRow+cx])
				}
			}
		}
		up3, uw, uh := upsampleBilinearGridConstant(crop, cw, ch, 3)
		sm3 := gaussianBlurConst255(up3, uw, uh, kernText)
		cb := bb.X1 - bb.X0
		if bh := bb.Y1 - bb.Y0; bh > cb {
			cb = bh
		}
		for _, loop := range findContours(sm3, uw, uh, level) {
			if len(loop) < 12 {
				continue
			}
			pts := make([]Pt, len(loop))
			minX, maxX, minY, maxY := 1e9, -1e9, 1e9, -1e9
			for i, p := range loop {
				px := (p.X+0.5)/3.0 - 0.5 + float64(x0)
				py := (p.Y+0.5)/3.0 - 0.5 + float64(y0)
				pts[i] = Pt{px, py}
				if px < minX {
					minX = px
				}
				if px > maxX {
					maxX = px
				}
				if py < minY {
					minY = py
				}
				if py > maxY {
					maxY = py
				}
			}
			area := polyArea(pts)
			if area < 1.8 {
				continue
			}
			bmax := maxX - minX
			if dy := maxY - minY; dy > bmax {
				bmax = dy
			}
			textContours = append(textContours, ContourRec{pts, area, bmax, cid, cb})
			ccContourCount[cid]++
		}
	}

	// 2. 2x SDF for large bond skeleton (small CCs masked out)
	if hasLarge {
		bondImg := make([]float64, w*h)
		for i := 0; i < w*h; i++ {
			l := int(ccLbl[i])
			if l > 0 && isSmall[l] {
				bondImg[i] = 255.0
			} else {
				bondImg[i] = float64(gray[i])
			}
		}
		up2, uw, uh := upsampleBilinearGridConstant(bondImg, w, h, 2)
		sm2 := gaussianBlurConst255(up2, uw, uh, kernBond)
		for _, loop := range findContours(sm2, uw, uh, level) {
			if len(loop) < 8 {
				continue
			}
			pts := make([]Pt, len(loop))
			minX, maxX, minY, maxY := 1e9, -1e9, 1e9, -1e9
			for i, p := range loop {
				px := (p.X+0.5)*0.5 - 0.5
				py := (p.Y+0.5)*0.5 - 0.5
				pts[i] = Pt{px, py}
				if px < minX {
					minX = px
				}
				if px > maxX {
					maxX = px
				}
				if py < minY {
					minY = py
				}
				if py > maxY {
					maxY = py
				}
			}
			area := polyArea(pts)
			if area < 1.8 {
				continue
			}
			bmax := maxX - minX
			if dy := maxY - minY; dy > bmax {
				bmax = dy
			}
			if bmax < 28.0 && area < 280.0 {
				textContours = append(textContours, ContourRec{pts, area, bmax, -1, 999})
			} else {
				bondContours = append(bondContours, ContourRec{pts, area, bmax, 0, 999})
			}
		}
	}

	// 3. Regime A hash-wedge clustering
	var hashCands []HashCand
	for idxT, rec := range textContours {
		if rec.CID > 0 && rec.CB <= 26 && rec.Area >= 3.2 && rec.Area <= 125.0 && ccContourCount[rec.CID] == 1 {
			sol := contourSolidity(rec.Pts, rec.Area)
			if sol >= 0.74 {
				var c Pt
				for _, p := range rec.Pts {
					c.X += p.X
					c.Y += p.Y
				}
				c.X /= float64(len(rec.Pts))
				c.Y /= float64(len(rec.Pts))
				sxx, syy, sxy := 0.0, 0.0, 0.0
				for _, p := range rec.Pts {
					dx, dy := p.X-c.X, p.Y-c.Y
					sxx += dx * dx
					syy += dy * dy
					sxy += dx * dy
				}
				ang := 0.5 * math.Atan2(2*sxy, sxx-syy)
				uAx := Pt{math.Cos(ang), math.Sin(ang)}
				vAx := Pt{-uAx.Y, uAx.X}
				uMin, uMax, vMin, vMax := 1e9, -1e9, 1e9, -1e9
				for _, p := range rec.Pts {
					dx, dy := p.X-c.X, p.Y-c.Y
					pu := dx*uAx.X + dy*uAx.Y
					pv := dx*vAx.X + dy*vAx.Y
					if pu < uMin {
						uMin = pu
					}
					if pu > uMax {
						uMax = pu
					}
					if pv < vMin {
						vMin = pv
					}
					if pv > vMax {
						vMax = pv
					}
				}
				maj := uMax - uMin
				mnr := vMax - vMin
				aspect := maj / math.Max(0.3, mnr)
				if mnr <= 5.6 && maj <= 25.0 {
					hashCands = append(hashCands, HashCand{
						Idx: idxT, Pts: rec.Pts, Area: rec.Area, Sol: sol,
						Center: c, U: uAx, Maj: maj, Mnr: mnr, Aspect: aspect, Elongated: aspect >= 1.40,
					})
				}
			}
		}
	}
	hashFitted := clusterHashWedges(hashCands)

	// 4. Emit compact relative SVG path
	buf := make([]byte, 0, 2048)
	penX, penY := 0.0, 0.0

	for idxT, rec := range textContours {
		if fp, ok := hashFitted[idxT]; ok {
			buf = emitSubpath(buf, fp.Start, fp.Ops, &penX, &penY)
			continue
		}
		pts := rec.Pts
		kC := 3
		if rec.CID > 0 {
			kC = 5
		}
		corners, isSmooth := detectCorners(pts, kC, 36.0, kC)
		np := len(pts)
		m := len(corners)
		spans := make([][]Pt, m)
		var smoothTans []Pt
		var hasSmooth []bool
		if isSmooth {
			smoothTans = make([]Pt, m)
			hasSmooth = make([]bool, m)
		}
		for ci := 0; ci < m; ci++ {
			i0 := corners[ci]
			i1 := corners[(ci+1)%m]
			if i1 > i0 {
				spans[ci] = pts[i0 : i1+1]
			} else {
				seg := make([]Pt, 0, np-i0+i1+1)
				seg = append(seg, pts[i0:]...)
				seg = append(seg, pts[:i1+1]...)
				spans[ci] = seg
			}
			if isSmooth {
				km := kC
				if alt := np / 12; alt < km {
					km = alt
				}
				if km < 2 {
					km = 2
				}
				pN := pts[(i0+km)%np]
				pP := pts[(i0-km+np)%np]
				smoothTans[ci] = unit(Pt{pN.X - pP.X, pN.Y - pP.Y})
				hasSmooth[ci] = true
			}
		}
		start, ops := refineClosedSpans(
			spans, 0.20, 0.18, 4.0, 0.35, 0.22, 0.30, 3.0, false,
			smoothTans, hasSmooth, kC, 0.28, 5,
		)
		buf = emitSubpath(buf, start, ops, &penX, &penY)
	}

	for _, rec := range bondContours {
		pts := rec.Pts
		corners, _ := detectCorners(pts, 6, 26.0, 6)
		np := len(pts)
		m := len(corners)
		var spans [][]Pt
		for ci := 0; ci < m; ci++ {
			i0 := corners[ci]
			i1 := corners[(ci+1)%m]
			var seg []Pt
			if i1 > i0 {
				seg = pts[i0 : i1+1]
			} else {
				seg = make([]Pt, 0, np-i0+i1+1)
				seg = append(seg, pts[i0:]...)
				seg = append(seg, pts[:i1+1]...)
			}
			spans = append(spans, splitShallowBends(seg, 0.60, 0.50)...)
		}
		start, ops := refineClosedSpans(
			spans, 0.60, 0.38, 4.5, 0.85, 0.50, 0.85, 1.2, true,
			nil, nil, 4, 0.58, 5,
		)
		buf = emitSubpath(buf, start, ops, &penX, &penY)
	}

	return buf
}

// ---------------------------------------------------------------------------
// Binary IPC streaming over stdin / stdout across NumCPU workers
// ---------------------------------------------------------------------------

func main() {
	nWorkers := runtime.NumCPU()
	if nWorkers < 1 {
		nWorkers = 1
	}

	jobs := make(chan Job, nWorkers*4)
	results := make(chan Result, nWorkers*4)

	// Writer goroutine
	var writerWG sync.WaitGroup
	writerWG.Add(1)
	go func() {
		defer writerWG.Done()
		bw := bufio.NewWriterSize(os.Stdout, 1<<20)
		var hdr [12]byte
		for res := range results {
			binary.LittleEndian.PutUint32(hdr[0:4], res.ID)
			binary.LittleEndian.PutUint16(hdr[4:6], res.TW)
			binary.LittleEndian.PutUint16(hdr[6:8], res.TH)
			binary.LittleEndian.PutUint32(hdr[8:12], uint32(len(res.Path)))
			_, _ = bw.Write(hdr[:])
			if len(res.Path) > 0 {
				_, _ = bw.Write(res.Path)
			}
		}
		_ = bw.Flush()
	}()

	// Worker pool
	var workersWG sync.WaitGroup
	for i := 0; i < nWorkers; i++ {
		workersWG.Add(1)
		go func() {
			defer workersWG.Done()
			for j := range jobs {
				gray, tw, th := decodeAndTrim(int(j.W), int(j.H), j.Data)
				path := vectorize(gray, tw, th)
				results <- Result{ID: j.ID, TW: uint16(tw), TH: uint16(th), Path: path}
			}
		}()
	}

	// Reader loop on stdin
	br := bufio.NewReaderSize(os.Stdin, 1<<20)
	var hdr [12]byte
	for {
		_, err := io.ReadFull(br, hdr[:])
		if err == io.EOF {
			break
		}
		if err != nil {
			os.Exit(2)
		}
		id := binary.LittleEndian.Uint32(hdr[0:4])
		w := binary.LittleEndian.Uint16(hdr[4:6])
		h := binary.LittleEndian.Uint16(hdr[6:8])
		dlen := binary.LittleEndian.Uint32(hdr[8:12])
		data := make([]byte, dlen)
		if _, err := io.ReadFull(br, data); err != nil {
			os.Exit(3)
		}
		jobs <- Job{ID: id, W: w, H: h, Data: data}
	}
	close(jobs)
	workersWG.Wait()
	close(results)
	writerWG.Wait()
}
