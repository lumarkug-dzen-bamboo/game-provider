/**
 * Player site skeleton. Next steps (stage 1): i18n routing per market
 * language, registration/login, wallet and cashier (fiat + USDT/USDC),
 * game lobby from the catalogue, game launch iframe, RG settings page.
 */
export default function Home() {
  const sections = ['Lobby', 'Live casino', 'Promotions', 'Cashier', 'Responsible gaming'];
  return (
    <main style={{ maxWidth: 960, margin: '0 auto', padding: 24 }}>
      <h1>Casino</h1>
      <p>Player front-end skeleton (Next.js, PWA, multi-language, multi-currency).</p>
      <ul>
        {sections.map((s) => (
          <li key={s}>{s}</li>
        ))}
      </ul>
      <footer style={{ marginTop: 48, fontSize: 12, color: '#666' }}>
        18+ · Play responsibly · Licence details are rendered per market from the jurisdiction config.
      </footer>
    </main>
  );
}
