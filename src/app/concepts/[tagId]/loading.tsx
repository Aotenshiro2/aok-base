// Retour de Brice (30/11/2026) : « latence nette au clic sur une carte concept ».
// La fiche se calcule côté serveur (séances, captures, friction, suggestions) :
// sans cet écran, le clic semblait ne rien faire jusqu'à l'arrivée de la page.
// Next l'affiche dès le clic, le temps que la fiche arrive.

export default function ChargementConcept() {
  const bloc = (h: number) => (
    <div className="rounded-2xl animate-pulse" style={{ height: h, background: 'var(--node-bg)', border: '1px solid var(--node-border)' }} />
  )
  return (
    <div className="min-h-screen" style={{ background: 'var(--canvas-bg)' }}>
    <div className="max-w-4xl mx-auto px-5 sm:px-6 py-6 sm:py-8" aria-busy="true" aria-label="Chargement du concept">
      <div className="h-3 w-24 rounded mb-5 animate-pulse" style={{ background: 'var(--node-border)' }} />
      <div className="h-7 w-56 rounded mb-3 animate-pulse" style={{ background: 'var(--node-border)' }} />
      <p className="text-[12px] mb-6" style={{ color: 'var(--node-meta)' }}>On rassemble tes notes sur ce concept…</p>
      <div className="space-y-3">
        {bloc(72)}
        {bloc(140)}
        {bloc(110)}
      </div>
    </div>
    </div>
  )
}
