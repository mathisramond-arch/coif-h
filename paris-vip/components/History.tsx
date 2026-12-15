import { KIND_LABEL, RESULT_LABEL, fmtOdds, type Tip } from '@/lib/site';

const short = (d: string) => new Intl.DateTimeFormat('fr-FR', { day: '2-digit', month: '2-digit', timeZone: 'UTC' }).format(new Date(d + 'T12:00:00Z'));

export function History({ tips }: { tips: Tip[] }) {
  if (!tips.length) return <p className="meta">Pas encore d’historique : les premiers résultats arrivent bientôt.</p>;
  return (
    <div className="scroll"><table>
      <thead><tr><th>Date</th><th>Type</th><th>Match</th><th>Pronostic</th><th className="n">Cote</th><th className="n">Résultat</th></tr></thead>
      <tbody>{tips.map((t) => (
        <tr key={t.id}>
          <td>{short(t.day)}</td>
          <td style={{ color: t.kind === 'safe' ? 'var(--safe)' : 'var(--fun)', fontWeight: 800 }}>{KIND_LABEL[t.kind]}</td>
          <td>{t.match}</td><td>{t.pick}</td>
          <td className="n">{fmtOdds(t.odds)}</td>
          <td className="n"><span className={`badge ${t.result}`}>{RESULT_LABEL[t.result]}</span></td>
        </tr>
      ))}</tbody>
    </table></div>
  );
}
