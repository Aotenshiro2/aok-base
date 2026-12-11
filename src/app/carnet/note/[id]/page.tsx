import { createClient } from '@/lib/supabase/server'
import { redirect } from 'next/navigation'
import Link from 'next/link'
import { prisma } from '@/lib/db'

// Le pont du Carnet vers le Journal (Brice, 11/12/2026) : « Lire cette note
// dans le Journal d'études », dans le menu « Approfondir » du Carnet. Le
// Carnet ne connaît que SON identifiant de note (extensionNoteId) : on
// retrouve la note du membre et on ouvre son écran de lecture.
export default async function NoteDuCarnet({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params
  const supabase = await createClient()
  const { data: { user } } = await supabase.auth.getUser()
  if (!user) redirect(`/auth?redirectTo=${encodeURIComponent(`/carnet/note/${id}`)}`)

  const note = await prisma.note.findFirst({
    where: { userId: user.id, OR: [{ extensionNoteId: id }, { id }] },
    select: { id: true },
  })
  if (note) redirect(`/notes/${note.id}/lecture`)

  return (
    <main className="min-h-screen flex items-center justify-center p-6">
      <div className="max-w-sm text-center space-y-3">
        <h1 className="text-lg font-semibold">Cette note n’est pas encore arrivée</h1>
        <p className="text-sm text-muted-foreground">
          Elle partira du Carnet à la prochaine synchronisation. Vérifie que tu es connecté au Carnet avec ce même compte.
        </p>
        <Link href="/" className="inline-block text-sm font-medium underline underline-offset-2">Ouvrir mon Journal</Link>
      </div>
    </main>
  )
}
