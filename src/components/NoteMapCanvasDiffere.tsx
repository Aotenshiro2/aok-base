'use client'

import dynamic from 'next/dynamic'

// La carte des notes (React Flow) chargée à la demande (04/12/2026) : la page
// d'accueil ne la rend que pour un membre connecté, la landing des visiteurs ne
// télécharge donc plus React Flow. Importée depuis un composant client, sinon
// Next garde ses morceaux dans le premier chargement de la route. En attendant
// son code, un fond neutre de la même taille (la couleur est celle du parent).
const NoteMapCanvasDiffere = dynamic(() => import('./NoteMapCanvas'), {
  loading: () => <div style={{ width: '100%', height: '100%' }} />,
})

export default NoteMapCanvasDiffere
