#!/usr/bin/env python3
"""
Ultra-fast full-database ChemDraw SVG builder (Python liblzma + native Go 16-goroutine core).

1. Scans all syntheses from web/public/data/catalog.json + pack_XX.bin
   (molecule images `start` and `step.target`, plus `step.reagent` conditions/reagents,
   including sub-sequences — skipping named-reaction labels and citations).
2. Deduplicates identical bitmaps by blake2b content hash.
3. Streams all unique gray4 payloads through the native Go vectorizer (`vec_go.exe`)
   running 16 goroutines (exact v2 3-regime max-precision algorithm, Mean IoU 96.44%).
4. Compresses per-synthesis JSON maps in parallel across 16 CPU cores using
   `lzma.compress(..., preset=6)` into GitHub-safe <= 45 MB chunks:
     - web/public/data/svg_pack_00.bin, svg_pack_01.bin, ...
     - web/public/data/svg_catalog.json
"""

from __future__ import annotations

import hashlib
import json
import lzma
import os
import struct
import subprocess
import time
from concurrent.futures import ProcessPoolExecutor, ThreadPoolExecutor
from pathlib import Path
from typing import Any

REPO_ROOT = Path(__file__).resolve().parents[2]
DATA_DIR = REPO_ROOT / "web" / "public" / "data"
GO_DIR = Path(__file__).resolve().parent / "vec_go"
VEC_GO_BIN = Path(
    r"C:\Users\kusma\.gemini\antigravity\brain\e8d4de52-dd3c-4296-a475-ecf915efe4d9\scratch\vec_go.exe"
)
MAX_CHUNK_BYTES = 45 * 1024 * 1024  # 45 MB (safe below GitHub's 50 MB warning)


def _ensure_go_binary() -> Path:
    if VEC_GO_BIN.exists():
        return VEC_GO_BIN
    local_bin = GO_DIR / ("vec_go.exe" if os.name == "nt" else "vec_go")
    if local_bin.exists():
        return local_bin
    VEC_GO_BIN.parent.mkdir(parents=True, exist_ok=True)
    print(f"Building Go vectorizer at {VEC_GO_BIN} ...", flush=True)
    subprocess.run(["go", "build", "-o", str(VEC_GO_BIN), "."], cwd=str(GO_DIR), check=True)
    return VEC_GO_BIN


def _scan_chunk(args: tuple[str, list[dict[str, Any]]]) -> list[tuple[str, int, dict[int, tuple[str, int, int, bytes]]]]:
    """Decompress all syntheses in a single pack_XX.bin and extract molecule records."""
    chunk_name, chunk_items = args
    chunk_path = DATA_DIR / chunk_name
    out = []
    with open(chunk_path, "rb") as pf:
        for it in chunk_items:
            pf.seek(it["o"])
            raw = lzma.decompress(pf.read(it["l"]))
            tlen = struct.unpack("<i", raw[:4])[0]
            tree = json.loads(raw[4 : 4 + tlen].decode("utf-8"))
            pos = 4 + tlen
            recs: list[tuple[int, int, int, int, int]] = []
            while pos + 9 <= len(raw):
                mode = raw[pos]
                w, h, dlen = struct.unpack("<HHI", raw[pos + 1 : pos + 9])
                pos += 9
                recs.append((mode, w, h, pos, dlen))
                pos += dlen

            mol_idxs: set[int] = set()

            def _walk(node: dict[str, Any]) -> None:
                s_idx = node.get("start")
                if isinstance(s_idx, int) and 0 <= s_idx < len(recs):
                    mol_idxs.add(s_idx)
                for st in node.get("steps") or []:
                    t_idx = st.get("target")
                    if isinstance(t_idx, int) and 0 <= t_idx < len(recs):
                        mol_idxs.add(t_idx)
                    r_idx = st.get("reagent")
                    if isinstance(r_idx, int) and 0 <= r_idx < len(recs):
                        mol_idxs.add(r_idx)
                    if isinstance(st.get("sub"), dict):
                        _walk(st["sub"])

            _walk(tree)

            top_steps = tree.get("steps") or []
            if top_steps and isinstance(top_steps[-1].get("target"), int):
                target_rec_idx = top_steps[-1]["target"]
            elif isinstance(tree.get("start"), int):
                target_rec_idx = tree["start"]
            else:
                target_rec_idx = -1

            rec_map: dict[int, tuple[str, int, int, bytes]] = {}
            for midx in sorted(mol_idxs):
                mode, w, h, off, dlen = recs[midx]
                if mode != 0 or w <= 0 or h <= 0:
                    continue
                payload = raw[off : off + dlen]
                hkey = hashlib.blake2b(struct.pack("<HH", w, h) + payload, digest_size=12).hexdigest()
                rec_map[midx] = (hkey, w, h, payload)
            out.append((it["p"], target_rec_idx, rec_map))
    return out


def _compress_one(args: tuple[str, int, bytes]) -> tuple[str, int, int, bytes]:
    path_str, target_rec_idx, raw_json = args
    blob = lzma.compress(raw_json, preset=6)
    return path_str, target_rec_idx, len(raw_json), blob


def main() -> None:
    t_start = time.time()
    bin_path = _ensure_go_binary()
    cat = json.loads((DATA_DIR / "catalog.json").read_text("utf-8"))
    items = [it for it in cat["items"] if it["c"] >= 0 and it["l"] > 0]
    print(f"Scanning {len(items)} syntheses across {len(cat['chunks'])} pack chunks ...", flush=True)

    by_chunk: dict[str, list[dict[str, Any]]] = {}
    for it in items:
        cname = cat["chunks"][it["c"]]
        by_chunk.setdefault(cname, []).append(it)

    unique_jobs: list[tuple[int, int, bytes]] = []
    hash_to_id: dict[str, int] = {}
    syn_maps: list[tuple[str, int, dict[int, int]]] = []
    total_refs = 0

    with ThreadPoolExecutor(max_workers=min(8, len(by_chunk))) as ex:
        for chunk_res in ex.map(_scan_chunk, sorted(by_chunk.items())):
            for path_str, target_rec_idx, rec_map in chunk_res:
                id_map: dict[int, int] = {}
                for midx, (hkey, w, h, payload) in rec_map.items():
                    total_refs += 1
                    uid = hash_to_id.get(hkey)
                    if uid is None:
                        uid = len(unique_jobs)
                        hash_to_id[hkey] = uid
                        unique_jobs.append((w, h, payload))
                    id_map[midx] = uid
                if id_map:
                    syn_maps.append((path_str, target_rec_idx, id_map))

    t_scan = time.time() - t_start
    n_unique = len(unique_jobs)
    print(f"Scan done in {t_scan:.1f}s: {total_refs} refs -> {n_unique} unique bitmaps (molecules + reagents)", flush=True)

    # Stream to native Go vectorizer over stdin/stdout concurrently
    t_vec = time.time()
    print(f"Vectorizing {n_unique} unique bitmaps with native Go ({bin_path.name}) ...", flush=True)
    proc = subprocess.Popen(
        [str(bin_path)],
        stdin=subprocess.PIPE,
        stdout=subprocess.PIPE,
        bufsize=1 << 20,
    )
    assert proc.stdin is not None and proc.stdout is not None

    svg_by_id: list[list[Any] | None] = [None] * n_unique

    def _feed() -> None:
        hdr = bytearray(12)
        for uid, (w, h, data) in enumerate(unique_jobs):
            struct.pack_into("<IHHI", hdr, 0, uid, w, h, len(data))
            proc.stdin.write(hdr)  # type: ignore[union-attr]
            proc.stdin.write(data)  # type: ignore[union-attr]
        proc.stdin.close()  # type: ignore[union-attr]

    import threading
    feeder = threading.Thread(target=_feed, daemon=True)
    feeder.start()

    done = 0
    stdout = proc.stdout
    while True:
        hdr = stdout.read(12)
        if not hdr or len(hdr) < 12:
            break
        uid, tw, th, plen = struct.unpack("<IHHI", hdr)
        path_d = stdout.read(plen).decode("utf-8") if plen > 0 else ""
        svg_by_id[uid] = [tw, th, path_d]
        done += 1
        if done % 10000 == 0 or done == n_unique:
            dt = time.time() - t_vec
            rate = done / max(0.01, dt)
            eta = (n_unique - done) / max(0.01, rate)
            print(
                f"  {done:6d}/{n_unique} ({100.0 * done / n_unique:5.1f}%) | "
                f"{rate:6.1f} mol/s | elapsed {dt:5.1f}s | ETA {eta:4.1f}s",
                flush=True,
            )

    feeder.join()
    rc = proc.wait()
    if rc != 0 or done != n_unique:
        raise RuntimeError(f"vec_go failed: rc={rc}, received={done}/{n_unique}")
    del unique_jobs
    print(f"Go vectorization complete in {time.time() - t_vec:.1f}s!", flush=True)

    # Parallel LZMA/XZ compression of per-synthesis JSON maps across all CPU cores
    t_comp = time.time()
    n_workers = os.cpu_count() or 8
    print(f"Compressing {len(syn_maps)} syntheses with xz (preset=6) on {n_workers} cores ...", flush=True)

    comp_jobs: list[tuple[str, int, bytes]] = []
    for path_str, target_rec_idx, id_map in syn_maps:
        syn_obj = {str(ridx): svg_by_id[uid] for ridx, uid in id_map.items()}
        raw_json = json.dumps(syn_obj, ensure_ascii=False, separators=(",", ":")).encode("utf-8")
        comp_jobs.append((path_str, target_rec_idx, raw_json))
    del svg_by_id

    for old in DATA_DIR.glob("svg_pack_*.bin"):
        old.unlink()

    chunk_idx = 0
    chunk_offset = 0
    chunk_file = open(DATA_DIR / f"svg_pack_{chunk_idx:02d}.bin", "wb")
    chunk_sizes: list[int] = []
    manifest_items: dict[str, list[int]] = {}
    total_raw_json = 0
    total_xz_bytes = 0

    try:
        with ProcessPoolExecutor(max_workers=n_workers) as ex:
            for path_str, target_rec_idx, rlen, blob in ex.map(_compress_one, comp_jobs, chunksize=32):
                blen = len(blob)
                total_raw_json += rlen
                total_xz_bytes += blen
                if chunk_offset > 0 and chunk_offset + blen > MAX_CHUNK_BYTES:
                    chunk_file.close()
                    chunk_sizes.append(chunk_offset)
                    chunk_idx += 1
                    chunk_offset = 0
                    chunk_file = open(DATA_DIR / f"svg_pack_{chunk_idx:02d}.bin", "wb")
                offset = chunk_offset
                chunk_file.write(blob)
                chunk_offset += blen
                manifest_items[path_str] = [chunk_idx, offset, blen, target_rec_idx]
    finally:
        chunk_file.close()
        chunk_sizes.append(chunk_offset)

    manifest = {
        "version": 1,
        "chunks": [f"svg_pack_{i:02d}.bin" for i in range(len(chunk_sizes))],
        "chunkSizes": chunk_sizes,
        "items": manifest_items,
    }
    cat_out = DATA_DIR / "svg_catalog.json"
    cat_out.write_text(json.dumps(manifest, ensure_ascii=False, separators=(",", ":")), encoding="utf-8")

    total_time = time.time() - t_start
    print(f"\nALL DONE in {total_time:.1f}s (xz pack: {time.time() - t_comp:.1f}s)!", flush=True)
    print(f"Syntheses packed: {len(manifest_items)} | Unique bitmaps: {n_unique}", flush=True)
    print(
        f"Raw SVG JSON: {total_raw_json / (1024*1024):.1f} MB -> "
        f"XZ packed: {total_xz_bytes / (1024*1024):.1f} MB ({len(chunk_sizes)} chunks)",
        flush=True,
    )
    for i, sz in enumerate(chunk_sizes):
        print(f"  svg_pack_{i:02d}.bin: {sz / (1024*1024):.2f} MB", flush=True)
    print(f"  svg_catalog.json: {cat_out.stat().st_size / 1024:.1f} KB", flush=True)


if __name__ == "__main__":
    main()
