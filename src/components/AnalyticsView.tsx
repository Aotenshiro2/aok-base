import { TrendingDown, Crosshair, LineChart, BarChart2, Clock } from 'lucide-react'
import type { MentoratBrief } from '@/lib/mentorat-brief'
import Link from 'next/link'
import { fmtR, partGagnants, lignesSignificatives, PERIODES, type Issues } from '@/lib/analytics-quand-pur'

// Le D (24/09/2026) est opt-in côté extension : ses colonnes n'apparaissent
// que si l'élève en a posé, pour ne pas polluer les stats de ceux qui n'en ont pas.
// En dessous, les analyses tournent sur trop peu de matiere (ROADMAP, 31/08 : « il tourne a vide »).
const SEUIL_JUGEMENTS = 10
const GRADES = ['A', 'B', 'C'] as const
const GRADES_AVEC_D = ['A', 'B', 'C', 'D'] as const
const GRADE_COLOR: Record<string, string> = { A: '#22c55e', B: '#f59e0b', C: '#ef4444', D: '#991b1b' }
// Texte d'une lettre : le D (#991b1b) est illisible sur fond sombre, il prend red-300 en sombre comme dans NoteReader.
const classeTexteGrade = (g: string) => (g === 'D' ? 'text-[#991b1b] dark:text-red-300' : '')
const styleTexteGrade = (g: string) => (g === 'D' ? undefined : { color: GRADE_COLOR[g] })
const CAUSES = [
  { key: 'technique', label: 'Technique' },
  { key: 'connaissance', label: 'Connaissance' },
  { key: 'emotionnel', label: 'Émotionnel' },
] as const
const OUTCOMES = [
  { key: 'gain', label: 'Gain', color: '#22c55e' },
  { key: 'perte', label: 'Perte', color: '#ef4444' },
  { key: 'be', label: 'BE', color: 'var(--node-meta)' },
] as const

export type AnalyticsStats = {
  total: number
  grades: Record<string, number>
  causes: Record<string, number>
  calibration: Record<string, Record<string, number>>
  tradeVerdicts: number
  timeline: { month: string; A: number; B: number; C: number; D: number }[]
  /** 0.4 : R, jours et heures (calculés par le brief mentor) */
  quand?: {
    periode: number
    enR: MentoratBrief['trades']['enR']
    parJour: MentoratBrief['trades']['parJour']
    parHeure: MentoratBrief['trades']['parHeure']
  }
}

function LigneIssues({ label, i }: { label: string; i: Issues }) {
  const n = i.gain + i.perte + i.be
  const part = partGagnants(i)
  return (
    <div className="flex items-center gap-3">
      <span className="text-xs w-20 flex-shrink-0" style={{ color: 'var(--node-title)' }}>{label}</span>
      <div className="flex-1 flex h-2.5 rounded-full overflow-hidden" style={{ background: 'var(--canvas-bg)' }}>
        {OUTCOMES.map(o => i[o.key] > 0 && <div key={o.key} title={`${i[o.key]} ${o.label}`} style={{ width: `${(i[o.key] / n) * 100}%`, background: o.color }} />)}
      </div>
      <span className="text-xs w-20 flex-shrink-0 text-right whitespace-nowrap tabular-nums" style={{ color: 'var(--node-meta)' }}>{i.gain}/{n}{part !== null ? `\u00a0·\u00a0${part}\u00a0%` : ''}</span>
    </div>
  )
}

/** Les trois périodes, en boutons : un lien d'URL, rien en base. */
function ChoixPeriode({ actuelle }: { actuelle: number }) {
  return (
    <div className="flex gap-1.5 mb-4" role="group" aria-label="Période">
      {PERIODES.map(p => (
        <Link key={p} href={`/analytics?periode=${p}`} scroll={false} aria-current={p === actuelle ? 'true' : undefined}
          className="text-[12px] font-semibold px-3 py-1.5 rounded-full"
          style={p === actuelle
            ? { background: 'var(--node-title)', color: 'var(--node-bg)' }
            : { background: 'transparent', color: 'var(--node-meta)', border: '1px solid var(--node-border)' }}>
          {p === 365 ? '1 an' : `${p} jours`}
        </Link>
      ))}
    </div>
  )
}

function Quand({ q }: { q: NonNullable<AnalyticsStats['quand']> }) {
  const jours = lignesSignificatives(q.parJour, 1)
  const heures = lignesSignificatives(q.parHeure, 2)
  const r = q.enR
  const avecR = r ? (['A', 'B', 'C', 'D'] as const).filter(g => r.parGrade[g].n > 0) : []
  if (!r && jours.length === 0) {
    return <p className="text-[11px]" style={{ color: 'var(--node-meta)', opacity: 0.8 }}>Pas encore de trade clos sur les {q.periode} derniers jours. Les jours, les heures et les R apparaîtront ici dès tes premiers trades.</p>
  }
  return (
    <div className="space-y-5">
      {r && (
        <div>
          <p className="text-[11px] uppercase tracking-wide mb-2" style={{ color: 'var(--node-meta)' }}>En R ({r.saisis} trade{r.saisis > 1 ? 's' : ''} saisi{r.saisis > 1 ? 's' : ''})</p>
          <div className="flex flex-wrap gap-4 mb-2">
            {r.profitFactor !== null && <div><div className="text-xl font-bold" style={{ color: 'var(--node-title)' }}>{r.profitFactor.toFixed(2).replace('.', ',')}</div><div className="text-[11px]" style={{ color: 'var(--node-meta)' }}>profit factor</div></div>}
            <div><div className="text-xl font-bold" style={{ color: r.total >= 0 ? '#22c55e' : '#ef4444' }}>{fmtR(r.total)} R</div><div className="text-[11px]" style={{ color: 'var(--node-meta)' }}>total</div></div>
            {r.gagnantMoyen !== null && <div><div className="text-xl font-bold" style={{ color: '#22c55e' }}>{fmtR(r.gagnantMoyen)} R</div><div className="text-[11px]" style={{ color: 'var(--node-meta)' }}>gagnant moyen</div></div>}
            {r.perdantMoyen !== null && <div><div className="text-xl font-bold" style={{ color: '#ef4444' }}>{fmtR(-r.perdantMoyen)} R</div><div className="text-[11px]" style={{ color: 'var(--node-meta)' }}>perdant moyen</div></div>}
          </div>
          {r.seuilEquilibre !== null && <p className="text-xs mb-2" style={{ color: 'var(--node-meta)' }}>À ce ratio, ton win rate d&apos;équilibre est {r.seuilEquilibre.toFixed(0)} %.</p>}
          {avecR.length > 0 && (
            <p className="text-xs" style={{ color: 'var(--node-title)' }}>
              {avecR.map(g => <span key={g} className="mr-3"><span className={`font-semibold ${classeTexteGrade(g)}`} style={styleTexteGrade(g)}>{g}</span> {fmtR(r.parGrade[g].somme)} R ({r.parGrade[g].n})</span>)}
            </p>
          )}
        </div>
      )}
      {jours.length > 0 && (
        <div className="space-y-2">
          <p className="text-[11px] uppercase tracking-wide" style={{ color: 'var(--node-meta)' }}>Par jour de semaine (gagnants sur trades clos)</p>
          {jours.map(j => <LigneIssues key={j.jour} label={j.jour.charAt(0).toUpperCase() + j.jour.slice(1)} i={j} />)}
        </div>
      )}
      {heures.length > 0 && (
        <div className="space-y-2">
          <p className="text-[11px] uppercase tracking-wide" style={{ color: 'var(--node-meta)' }}>Par heure d&apos;entrée (heure de Paris, 2 trades clos au moins)</p>
          {heures.map(h => <LigneIssues key={h.heure} label={`${h.heure} h`} i={h} />)}
        </div>
      )}
    </div>
  )
}

function Section({ icon: Icon, title, subtitle, children }: { icon: React.ElementType; title: string; subtitle: string; children: React.ReactNode }) {
  return (
    <section className="rounded-2xl p-5" style={{ background: 'var(--node-bg)', border: '1px solid var(--node-border)', boxShadow: 'var(--node-shadow)' }}>
      <div className="flex items-center gap-2 mb-1">
        <Icon size={16} style={{ color: 'var(--node-title)' }} />
        <h2 className="text-sm font-semibold" style={{ color: 'var(--node-title)' }}>{title}</h2>
      </div>
      <p className="text-xs mb-4" style={{ color: 'var(--node-meta)' }}>{subtitle}</p>
      {children}
    </section>
  )
}

export default function AnalyticsView({ stats }: { stats: AnalyticsStats }) {
  const g = stats.grades
  const lettres: readonly ('A' | 'B' | 'C' | 'D')[] = (g.D ?? 0) > 0 ? GRADES_AVEC_D : GRADES
  const gradeTotal = g.A + g.B + g.C + (g.D ?? 0)
  const causeTotal = CAUSES.reduce((s, c) => s + (stats.causes[c.key] ?? 0), 0)
  const maxCause = Math.max(1, ...CAUSES.map(c => stats.causes[c.key] ?? 0))
  const maxMonth = Math.max(1, ...stats.timeline.map(t => t.A + t.B + t.C + t.D))

  return (
    <div className="flex-1 overflow-y-auto">
      <div className="max-w-3xl mx-auto px-6 py-8 space-y-4">
        <div>
          <div className="flex items-center gap-2 mb-1">
            <BarChart2 size={18} style={{ color: 'var(--node-title)' }} />
            <h1 className="text-xl font-bold" style={{ color: 'var(--node-title)' }}>Ce que tes jugements révèlent</h1>
          </div>
          <p className="text-sm" style={{ color: 'var(--node-meta)' }}>
            L&apos;objectif n&apos;est pas de multiplier les A, mais de <span style={{ color: '#ef4444' }}>faire fondre tes C</span> — remonter ton plancher (inchworm).
          </p>
        </div>

        {gradeTotal === 0 && (
          <div className="rounded-xl px-4 py-3 text-xs" style={{ background: 'var(--node-bg)', border: '1px solid var(--node-border)', color: 'var(--node-meta)' }}>
            Aucun jugement A/B/C pour l&apos;instant. Note tes trades et tes journées (« 30, une lettre, une phrase ») : ces analyses se rempliront toutes seules.{' '}
            <Link href="/trades/a-classer" className="underline" style={{ color: 'var(--node-title)' }}>Classer mes trades</Link>
          </div>
        )}
        {/* 0.4 (11/12/2026) : peu de jugements = chiffres fragiles, on dit combien il en manque et ou les poser. */}
        {gradeTotal > 0 && gradeTotal < SEUIL_JUGEMENTS && (
          <div className="rounded-xl px-4 py-3 text-xs" style={{ background: 'var(--node-bg)', border: '1px solid var(--node-border)', color: 'var(--node-meta)' }}>
            {gradeTotal} jugement{gradeTotal > 1 ? 's' : ''} sur la période : les chiffres ci-dessous bougent encore beaucoup. Note encore {SEUIL_JUGEMENTS - gradeTotal} trade{SEUIL_JUGEMENTS - gradeTotal > 1 ? 's' : ''} pour qu&apos;ils commencent à tenir.{' '}
            <Link href="/trades/a-classer" className="underline" style={{ color: 'var(--node-title)' }}>Classer mes trades</Link>
          </div>
        )}

        {/* ── Où je perds ── */}
        <Section icon={TrendingDown} title="Où je perds" subtitle="La répartition de tes notes et, surtout, la cause de tes B et C — ton levier n°1.">
          <div className="flex items-end gap-3 mb-5">
            {lettres.map(grade => (
              <div key={grade} className="flex-1 text-center">
                <div className={`text-2xl font-bold ${classeTexteGrade(grade)}`} style={styleTexteGrade(grade)}>{g[grade]}</div>
                <div className="text-[11px]" style={{ color: 'var(--node-meta)' }}>{grade}</div>
              </div>
            ))}
          </div>
          {gradeTotal > 0 && (
            <div className="flex h-2 rounded-full overflow-hidden mb-5" style={{ background: 'var(--canvas-bg)' }}>
              {lettres.map(grade => g[grade] > 0 && <div key={grade} style={{ width: `${(g[grade] / gradeTotal) * 100}%`, background: GRADE_COLOR[grade] }} />)}
            </div>
          )}
          {causeTotal > 0 ? (
            <div className="space-y-2">
              <p className="text-[11px] uppercase tracking-wide" style={{ color: 'var(--node-meta)' }}>Causes</p>
              {CAUSES.map(c => (
                <div key={c.key} className="flex items-center gap-3">
                  <span className="text-xs w-24 flex-shrink-0" style={{ color: 'var(--node-title)' }}>{c.label}</span>
                  <div className="flex-1 h-2.5 rounded-full overflow-hidden" style={{ background: 'var(--canvas-bg)' }}>
                    <div className="h-full rounded-full" style={{ width: `${((stats.causes[c.key] ?? 0) / maxCause) * 100}%`, background: 'var(--node-title)' }} />
                  </div>
                  <span className="text-xs w-6 text-right" style={{ color: 'var(--node-meta)' }}>{stats.causes[c.key] ?? 0}</span>
                </div>
              ))}
            </div>
          ) : (
            <p className="text-[11px]" style={{ color: 'var(--node-meta)', opacity: 0.8 }}>Aucune cause renseignée — ajoute une catégorie (technique / connaissance / émotionnel) à tes jugements de perte.</p>
          )}
        </Section>

        {/* ── Calibration ── */}
        <Section icon={Crosshair} title="Calibration — note × résultat" subtitle="Tes A gagnent-ils ? Tes C perdent-ils ? Le jugement est découplé du résultat : un A peut être une perte bien jouée.">
          {stats.tradeVerdicts > 0 ? (
            <div className="overflow-x-auto">
              <table className="text-xs" style={{ borderCollapse: 'collapse' }}>
                <thead>
                  <tr>
                    <th className="px-3 py-1.5"></th>
                    {OUTCOMES.map(o => <th key={o.key} className="px-3 py-1.5 text-center font-medium" style={{ color: o.color }}>{o.label}</th>)}
                  </tr>
                </thead>
                <tbody>
                  {lettres.map(grade => (
                    <tr key={grade}>
                      <td className={`px-3 py-1.5 font-semibold ${classeTexteGrade(grade)}`} style={styleTexteGrade(grade)}>{grade}</td>
                      {OUTCOMES.map(o => {
                        const v = stats.calibration[grade]?.[o.key] ?? 0
                        return <td key={o.key} className="px-3 py-1.5 text-center rounded" style={{ color: v ? 'var(--node-title)' : 'var(--node-meta)', background: v ? `${o.color}18` : 'transparent', fontWeight: v ? 600 : 400 }}>{v}</td>
                      })}
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          ) : (
            <p className="text-[11px]" style={{ color: 'var(--node-meta)', opacity: 0.8 }}>Pas encore de trade noté avec un résultat. Note quelques trades (A/B/C) : la grille croisera ton jugement et l&apos;issue.</p>
          )}
        </Section>

        {/* ── Progression ── */}
        <Section icon={LineChart} title="Progression" subtitle="Tes notes dans le temps. Le signe qui compte : la part de C qui diminue — le plancher qui remonte.">
          {stats.timeline.length >= 2 ? (
            <div className="flex items-end gap-2" style={{ height: 120 }}>
              {stats.timeline.map(t => {
                const tot = t.A + t.B + t.C + t.D
                return (
                  <div key={t.month} className="flex-1 flex flex-col items-center gap-1">
                    <div className="w-full flex flex-col-reverse rounded-md overflow-hidden" style={{ height: 90, background: 'var(--canvas-bg)' }}>
                      {lettres.map(grade => t[grade] > 0 && <div key={grade} title={`${t[grade]} ${grade}`} style={{ height: `${(t[grade] / maxMonth) * 100}%`, background: GRADE_COLOR[grade] }} />)}
                    </div>
                    <span className="text-[9px]" style={{ color: 'var(--node-meta)' }}>{t.month.slice(5)}/{t.month.slice(2, 4)}</span>
                    <span className="text-[9px]" style={{ color: 'var(--node-meta)', opacity: 0.6 }}>{tot}</span>
                  </div>
                )
              })}
            </div>
          ) : (
            <p className="text-[11px]" style={{ color: 'var(--node-meta)', opacity: 0.8 }}>Pas encore assez d&apos;historique (il faut des jugements sur plusieurs mois). La courbe du plancher apparaîtra ici.</p>
          )}
        </Section>

        {/* ── Quand et combien (0.4) ── */}
        {stats.quand && (
          <Section icon={Clock} title="Quand et combien" subtitle={`Tes résultats en R, par jour et par heure d'entrée, sur les ${stats.quand.periode} derniers jours. C'est là que se voit «\u00a0le vendredi, 0 gagnant sur 5\u00a0».`}>
            <ChoixPeriode actuelle={stats.quand.periode} />
            <Quand q={stats.quand} />
          </Section>
        )}
      </div>
    </div>
  )
}
