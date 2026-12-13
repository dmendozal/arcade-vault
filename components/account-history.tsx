import Link from "next/link";
import type { BestScore, RecentScore } from "@/lib/data/profile";

const numberFormat = new Intl.NumberFormat("es-ES");
const dateFormat = new Intl.DateTimeFormat("es-ES", {
  day: "2-digit",
  month: "2-digit",
  year: "numeric",
  timeZone: "UTC",
});

interface AccountHistoryProps {
  best: BestScore[];
  recent: RecentScore[];
  titles: Record<string, string>; // game id → title (active games)
}

export function AccountHistory({ best, recent, titles }: AccountHistoryProps) {
  const title = (id: string) => titles[id] ?? id;

  if (recent.length === 0) {
    return (
      <section className="account-section" aria-labelledby="account-history-title">
        <h2 id="account-history-title">Historial</h2>
        <div className="account-empty">
          <p>Todavía no tienes partidas guardadas. Juega una y tu puntaje aparecerá aquí.</p>
          <Link href="/library" className="btn">
            IR A LA BIBLIOTECA
          </Link>
        </div>
      </section>
    );
  }

  return (
    <>
      <section className="account-section" aria-labelledby="account-best-title">
        <h2 id="account-best-title">Mejor marca por juego</h2>
        <ul className="account-rows">
          {best.map((b) => (
            <li key={b.gameId}>
              <Link href={`/hall-of-fame?game=${encodeURIComponent(b.gameId)}`}>{title(b.gameId)}</Link>
              <span className="account-score">{numberFormat.format(b.best)}</span>
            </li>
          ))}
        </ul>
      </section>

      <section className="account-section" aria-labelledby="account-recent-title">
        <h2 id="account-recent-title">Últimas partidas</h2>
        <ul className="account-rows">
          {recent.map((r, i) => (
            <li key={`${r.gameId}-${r.createdAt}-${i}`}>
              <span>{title(r.gameId)}</span>
              <span className="account-date">{dateFormat.format(new Date(r.createdAt))}</span>
              <span className="account-score">{numberFormat.format(r.score)}</span>
            </li>
          ))}
        </ul>
      </section>
    </>
  );
}
