import { useState } from 'react';
import { CheckCircle2, Heart, Send } from 'lucide-react';
import '../styles/support.css';

const periods = ['На месяц', 'На 6 месяцев', 'Разово'];
const plans = [
  { name: 'Aufstieg Pro', monthly: 99, halfYear: 500 },
  { name: 'Aufstieg Pro+', monthly: 199, halfYear: 1000 },
];
const rubles = (value: number) => value.toLocaleString('ru-RU') + ' ₽';

export function SupportScreen() {
  const [period, setPeriod] = useState(0);
  const [selected, setSelected] = useState(0);
  const [amount, setAmount] = useState('250');
  const once = period === 2;
  const price = (plan: typeof plans[number]) => period === 1 ? plan.halfYear : plan.monthly;
  const valid = !once || (Number.isSafeInteger(Number(amount)) && Number(amount) >= 10);
  const summary = once
    ? valid ? 'Разовый перевод · ' + rubles(Number(amount)) : 'Введите сумму от 10 ₽ в целых рублях'
    : plans[selected].name + ' · ' + rubles(price(plans[selected])) + (period ? ' за 6 месяцев' : ' за месяц');
  const message = 'Здравствуйте! Хочу поддержать Aufstieg. ' + summary + '. Пришлите, пожалуйста, реквизиты СБП.';

  return (
    <section className="support-page" aria-labelledby="support-title">
      <header>
        <h1 id="support-title"><Heart aria-hidden="true" /> Поддержать проект</h1>
        <p>Спасибо, что помогаете развивать Aufstieg. Каталоги синтезов, цепочки и учебные материалы остаются бесплатными.</p>
      </header>
      <div className="support-options" role="group" aria-label="Срок поддержки">
        {periods.map((label, index) => (
          <button type="button" key={label} aria-pressed={period === index} onClick={() => setPeriod(index)}>{label}</button>
        ))}
      </div>
      {once ? (
        <div className="support-box">
          <h2>Разовая поддержка авторов</h2>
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
              <strong>{rubles(price(plan))} <small>{period ? 'за 6 месяцев' : 'за месяц'}</small></strong>
              {period === 1 && <span>Экономия {rubles(plan.monthly * 6 - plan.halfYear)}</span>}
              <span className="support-choice">{selected === i && <CheckCircle2 size={17} />} {selected === i ? 'Выбрано' : 'Выбрать'}</span>
            </button>
          ))}
        </div>
      )}
      <div className="support-box support-transfer">
        <div>
          <h2 aria-live="polite">{summary}</h2>
          <p>Запросите реквизиты у автора в Telegram. Перевод по СБП вы делаете в приложении своего банка. Автосписаний нет.</p>
        </div>
        <a aria-disabled={!valid} href={valid ? 'https://t.me/Eadweardik?text=' + encodeURIComponent(message) : undefined}
          target="_blank" rel="noopener noreferrer"><Send size={17} /> Запросить реквизиты</a>
      </div>
      <div className="support-box">
        <h2>Частые вопросы</h2>
        <details><summary>Чем отличаются Pro и Pro+?</summary>
          <p>Суммой поддержки. Оба варианта помогают развивать проект. Выбор на этой странице не меняет статус аккаунта.</p>
        </details>
        <details><summary>Как подтвердить перевод?</summary>
          <p>Напишите автору в том же чате Telegram. Если хотите, чтобы ваше имя появилось на стене благодарности, укажите, как вас подписать.</p>
        </details>
        <details><summary>Где следить за обновлениями?</summary>
          <p>Новости проекта выходят в канале <a href="https://t.me/Aufchem" target="_blank" rel="noopener noreferrer">@Aufchem</a>.</p>
        </details>
      </div>
    </section>
  );
}
