import { StrictMode, useState } from 'react';
import { createRoot } from 'react-dom/client';

/**
 * Back-office skeleton. Plan: Refine (or React Admin) on top of the
 * platform-api back-office endpoints, with screens gated by RBAC permissions.
 */
const SECTIONS = [
  { id: 'players', title: 'Игроки', perm: 'players.read' },
  { id: 'withdrawals', title: 'Очередь выводов', perm: 'withdrawals.approve' },
  { id: 'payments', title: 'Платежи', perm: 'payments.read' },
  { id: 'kyc', title: 'KYC', perm: 'kyc.review' },
  { id: 'risk', title: 'Риск и фрод', perm: 'risk.read' },
  { id: 'bonuses', title: 'Бонусы', perm: 'bonuses.manage' },
  { id: 'games', title: 'Игры', perm: 'games.manage' },
  { id: 'affiliates', title: 'Аффилиаты', perm: 'affiliates.manage' },
  { id: 'reports', title: 'Отчёты GGR/NGR', perm: 'reports.read' },
  { id: 'jurisdictions', title: 'Лицензии и рынки', perm: 'config.jurisdictions' },
  { id: 'staff', title: 'Сотрудники и роли', perm: 'staff.manage' },
] as const;

function App() {
  const [active, setActive] = useState<string>(SECTIONS[0].id);
  const section = SECTIONS.find((s) => s.id === active)!;
  return (
    <div style={{ display: 'flex', minHeight: '100vh', fontFamily: 'system-ui, sans-serif' }}>
      <nav style={{ width: 220, borderRight: '1px solid #ddd', padding: 16 }}>
        <strong>Back office</strong>
        <ul style={{ listStyle: 'none', padding: 0 }}>
          {SECTIONS.map((s) => (
            <li key={s.id}>
              <button onClick={() => setActive(s.id)} style={{ background: 'none', border: 0, padding: '6px 0', cursor: 'pointer', fontWeight: s.id === active ? 700 : 400 }}>
                {s.title}
              </button>
            </li>
          ))}
        </ul>
      </nav>
      <main style={{ padding: 24 }}>
        <h1>{section.title}</h1>
        <p>Раздел в разработке. Доступ: <code>{section.perm}</code></p>
      </main>
    </div>
  );
}

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <App />
  </StrictMode>,
);
