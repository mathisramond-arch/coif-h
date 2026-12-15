import { KIND_LABEL, RESULT_LABEL, fmtHour, fmtOdds, type Teaser, type Tip } from '@/lib/site';

export function TipCard({ t }: { t: Tip }) {
  return (
    <article className={`tip ${t.kind}`}>
      <div className="row sp">
        <span className="kind">{KIND_LABEL[t.kind]}</span>
        <span className={`badge ${t.result}`}>{RESULT_LABEL[t.result]}</span>
      </div>
      <div className="meta">{[t.sport, t.competition, fmtHour(t.kickoff)].filter(Boolean).join(' · ')}</div>
      <div className="match">{t.match}</div>
      <div className="pick">{t.pick}</div>
      <div className="odds"><small>Cote</small>{fmtOdds(t.odds)}</div>
      {t.analysis && <p className="an">{t.analysis}</p>}
    </article>
  );
}

export function LockedCard({ t, cta }: { t: Teaser; cta: React.ReactNode }) {
  return (
    <article className={`tip ${t.kind} lock`}>
      <span className="kind">{KIND_LABEL[t.kind]} du jour</span>
      <div className="ic" aria-hidden>🔒</div>
      <div className="meta">{[t.sport, t.competition, t.kickoff && `coup d’envoi ${fmtHour(t.kickoff)}`].filter(Boolean).join(' · ')}</div>
      <p className="meta" style={{ margin: 0 }}>Le match, le pronostic et la cote sont réservés aux membres VIP.</p>
      {cta}
    </article>
  );
}
