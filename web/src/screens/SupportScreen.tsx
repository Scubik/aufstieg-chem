import type { User } from 'firebase/auth';
import { isFirebaseConfigured } from '../firebase';
import { StatusBadge, useMembership } from '../Membership';
import { useState } from 'react';
import { CheckCircle2, Heart, Send, User as UserIcon } from 'lucide-react';
import { openExternalUrl } from '../utils/telegram';
import '../styles/support.css';

const periods = [
  { label: 'На месяц', term: 'за месяц', months: 1 },
  { label: 'На 6 месяцев', term: 'за 6 месяцев', months: 6 },
  { label: 'На год', term: 'за год', months: 12 },
  { label: 'Разово', term: '', months: 0 },
] as const;
const plans = [
  { name: 'Aufstieg Pro', monthly: 99, halfYear: 500, annual: 1000 },
  { name: 'Aufstieg Pro+', monthly: 199, halfYear: 1000, annual: 2000 },
];
const rubles = (value: number) => value.toLocaleString('ru-RU') + ' ₽';

export function SupportScreen({ user, signIn, busy }: {
  user: User | null;
  signIn: () => void;
  busy: boolean;
}) {
  const membership = useMembership();
  const status = membership?.uid === user?.uid ? membership : null;
  const [period, setPeriod] = useState(0);
  const [selected, setSelected] = useState(0);
  const [amount, setAmount] = useState('250');
  const { months, term } = periods[period];
  const once = months === 0;
  const price = (plan: typeof plans[number]) => months === 12 ? plan.annual : months === 6 ? plan.halfYear : plan.monthly;
  const valid = !once || (Number.isSafeInteger(Number(amount)) && Number(amount) >= 10);
  const summary = once
    ? valid ? 'Разовый перевод · ' + rubles(Number(amount)) : 'Введите сумму от 10 ₽ в целых рублях'
    : plans[selected].name + ' · ' + rubles(price(plans[selected])) + ' ' + term;
  const message = 'Здравствуйте! Хочу поддержать Aufstieg. ' + summary + '. ID аккаунта: ' + user?.uid + '. Пришлите, пожалуйста, реквизиты СБП.';
  const handleExternal = (event: React.MouseEvent<HTMLAnchorElement>, url: string) => {
    event.preventDefault();
    openExternalUrl(url);
  };

  return (
    <div className="v2-scroll">
      <section className="support-page" aria-labelledby="support-title">
        <header>
          <h1 id="support-title"><Heart size={22} strokeWidth={1.75} aria-hidden="true" /> Поддержать проект</h1>
          <p>Спасибо, что помогаете развивать Aufstieg. Каталоги синтезов и цепочки остаются бесплатными. Подписка Pro или Pro+ открывает статистику ВсОШ и экспериментальный тур.</p>
        </header>
        <div className="support-box support-account">
          <div>
            <h2>{user ? 'Ваш аккаунт' : isFirebaseConfigured ? 'Войдите для получения статуса' : 'Поддержка без аккаунта'}</h2>
            {user ? <>
              <p>{user.email || user.displayName} · ID <code>{user.uid}</code></p>
              <p aria-live="polite">
                {status?.error ? 'Не удалось проверить статус. Попробуйте позже.'
                  : !status || status.loading ? 'Проверяем статус…'
                  : status.until ? 'Статус действует до ' + status.until
                  : status.label ? 'Спасибо за разовую поддержку'
                  : 'Сейчас у вас бесплатный аккаунт.'}
              </p>
            </> : <p>{isFirebaseConfigured
              ? 'При первом входе через Google аккаунт создаётся автоматически.'
              : 'Вход через Google сейчас не подключён в этой сборке. Для поддержки можно написать напрямую в Telegram.'}</p>}
          </div>
          {user ? <StatusBadge /> : isFirebaseConfigured && (
            <button type="button" className="v2-btn primary" disabled={busy} onClick={signIn}>{busy ? 'Вход…' : 'Войти через Google'}</button>
          )}
        </div>
        <div className="support-options support-periods" role="group" aria-label="Срок поддержки">
          {periods.map(({ label }, index) => (
            <button type="button" key={label} aria-pressed={period === index} onClick={() => setPeriod(index)}>{label}</button>
          ))}
        </div>
        {once ? (
          <div className="support-box">
            <h2>Разовая поддержка авторов</h2>
            <p>После разового перевода администратор может по своему усмотрению открыть вам доступ к статистике ВсОШ.</p>
            <div className="support-options" role="group" aria-label="Сумма перевода">
              {[100, 250, 500, 1000].map(value => (
                <button type="button" key={value} aria-pressed={Number(amount) === value}
                  onClick={() => setAmount(String(value))}>{rubles(value)}</button>
              ))}
            </div>
            <label>Сумма в рублях
              <input type="number" inputMode="numeric" min="10" step="1" value={amount}
                aria-invalid={!valid} onChange={event => setAmount(event.target.value)} />
            </label>
          </div>
        ) : (
          <div className="support-plans">
            <div className="support-box">
              <h2>Aufstieg</h2>
              <strong>0 ₽</strong>
              <p>Органика, неорганика, коллекция и справочные ресурсы доступны всем.</p>
            </div>
            {plans.map((plan, i) => (
              <button type="button" key={plan.name} className="support-box" aria-pressed={selected === i}
                onClick={() => setSelected(i)}>
                <span className="support-name">{plan.name}</span>
                <strong>{rubles(price(plan))} <small>{term}</small></strong>
                <span>Статистика ВсОШ и экспериментальный тур</span>
                {months > 1 && <span>Экономия {rubles(plan.monthly * months - price(plan))}</span>}
                <span className="support-choice">{selected === i && <CheckCircle2 size={16} strokeWidth={1.75} />} {selected === i ? 'Выбрано' : 'Выбрать'}</span>
              </button>
            ))}
          </div>
        )}
        <div className="support-box support-transfer">
          <div>
            <h2 aria-live="polite">{summary}</h2>
            <a className="support-contact" href="https://t.me/Eadweardik" target="_blank" rel="noopener noreferrer"
              onClick={(e) => handleExternal(e, 'https://t.me/Eadweardik')}
              aria-label="Написать @Eadweardik в Telegram">
              <UserIcon size={16} aria-hidden="true" /> @Eadweardik
            </a>
            <p>{user
              ? 'В черновик Telegram добавятся ваш ID и сумма. Запросите реквизиты, переведите сумму по СБП и сообщите об оплате в том же чате.'
              : isFirebaseConfigured
                ? 'Сначала войдите через Google, чтобы связать перевод с аккаунтом.'
                : 'Напишите автору в Telegram — он пришлёт реквизиты СБП.'}</p>
          </div>
          {user && <a className="support-transfer-cta" aria-disabled={!valid}
            href={valid ? 'https://t.me/Eadweardik?text=' + encodeURIComponent(message) : undefined}
            target="_blank" rel="noopener noreferrer"
            onClick={(e) => {
              if (!valid) { e.preventDefault(); return; }
              handleExternal(e, 'https://t.me/Eadweardik?text=' + encodeURIComponent(message));
            }}><Send size={16} /> Запросить реквизиты</a>}
        </div>
        <div className="support-box">
          <h2>Частые вопросы</h2>
          <details><summary>Чем отличаются Pro и Pro+?</summary>
            <p>Оба тарифа открывают статистику ВсОШ и экспериментальный тур. Они отличаются суммой и значком рядом с аватаром. Pro и Pro+ действуют месяц, полгода или год с момента подтверждения. Продление того же тарифа добавляет срок, смена тарифа заменяет его сразу. Автосписаний нет.</p>
          </details>
          <details><summary>Как подтвердить перевод?</summary>
            <p>Укажите ID аккаунта и сумму в чате с автором. Когда автор проверит перевод и подтвердит его в админке, значок появится справа вверху. Доступ к статистике после разового перевода администратор подтверждает отдельно.</p>
          </details>
          <details><summary>Где следить за обновлениями?</summary>
            <p>Новости проекта выходят в канале <a href="https://t.me/Aufchem" target="_blank" rel="noopener noreferrer" onClick={(e) => handleExternal(e, 'https://t.me/Aufchem')}>@Aufchem</a>.</p>
          </details>
        </div>
      </section>
    </div>
  );
}
