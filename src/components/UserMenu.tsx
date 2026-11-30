'use client'

// Menu du compte, en haut à droite, le même sur l'accueil et sur tous les écrans.
// (30/11/2026, retour de Brice) Guide, Versions et Aide et idées y vivent : ce ne
// sont pas des gestes de l'étude, ils n'ont rien à faire dans la barre du bas.

import { useState } from 'react'
import { useRouter } from 'next/navigation'
import { HelpCircle, LifeBuoy, LogOut, Milestone, RotateCcw } from 'lucide-react'
import { createClient } from '@/lib/supabase/client'
import { LIBELLE_AIDE_IDEES, ouvrirAide } from '@/lib/besoins/decouverte'

interface UserMenuProps {
  user: { email: string; name: string; avatarUrl?: string }
}

const LIGNE: React.CSSProperties = {
  width: '100%', display: 'flex', alignItems: 'center', gap: 9, textAlign: 'left',
  padding: '9px 14px', fontSize: 13, color: 'var(--node-preview)',
  background: 'none', border: 'none', cursor: 'pointer',
}
const ICONE: React.CSSProperties = { color: 'var(--node-meta)', flexShrink: 0 }

export default function UserMenu({ user }: UserMenuProps) {
  const [open, setOpen] = useState(false)
  const router = useRouter()

  const handleSignOut = async () => {
    const supabase = createClient()
    // scope 'local' : le defaut ('global') revoque les sessions de TOUS les
    // appareils et de toutes les apps AOK, cockpit et extension compris.
    await supabase.auth.signOut({ scope: 'local' })
    router.push('/auth')
    router.refresh()
  }

  const aller = (href: string) => { setOpen(false); router.push(href) }
  const survol = {
    onMouseEnter: (e: React.MouseEvent<HTMLButtonElement>) => { e.currentTarget.style.background = 'var(--canvas-bg)' },
    onMouseLeave: (e: React.MouseEvent<HTMLButtonElement>) => { e.currentTarget.style.background = 'none' },
  }

  const initials = user.name
    ? user.name.split(' ').map(n => n[0]).join('').toUpperCase().slice(0, 2)
    : user.email?.[0]?.toUpperCase() ?? 'U'

  return (
    <div style={{ position: 'relative' }}>
      <button
        onClick={() => setOpen(o => !o)}
        style={{
          width: 34, height: 34, borderRadius: '50%',
          overflow: 'hidden', border: '2px solid var(--float-border)',
          boxShadow: 'var(--float-shadow)', cursor: 'pointer',
          background: 'var(--float-bg)', padding: 0,
          display: 'flex', alignItems: 'center', justifyContent: 'center',
        }}
        title={user.name || user.email}
      >
        {user.avatarUrl ? (
          // eslint-disable-next-line @next/next/no-img-element
          <img src={user.avatarUrl} alt={user.name} style={{ width: '100%', height: '100%', objectFit: 'cover' }} />
        ) : (
          <span style={{ fontSize: 12, fontWeight: 700, color: 'var(--node-title)', letterSpacing: '-0.02em' }}>
            {initials}
          </span>
        )}
      </button>

      {open && (
        <>
          <div style={{ position: 'fixed', inset: 0, zIndex: 40 }} onClick={() => setOpen(false)} />
          <div
            className="canvas-float-pill"
            style={{ position: 'absolute', right: 0, top: 42, zIndex: 50, minWidth: 220, overflow: 'hidden' }}
          >
            <div style={{ padding: '12px 14px', borderBottom: '1px solid var(--float-border)' }}>
              {user.name && <p style={{ fontSize: 13, fontWeight: 600, color: 'var(--node-title)', marginBottom: 2 }}>{user.name}</p>}
              <p style={{ fontSize: 11, color: 'var(--node-meta)', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>{user.email}</p>
            </div>
            <div style={{ padding: '4px 0', borderBottom: '1px solid var(--float-border)' }}>
              <button style={LIGNE} {...survol} onClick={() => aller('/guide')}>
                <HelpCircle size={14} style={ICONE} /> Guide
              </button>
              <button style={LIGNE} {...survol} onClick={() => aller('/versions')}>
                <Milestone size={14} style={ICONE} /> Versions
              </button>
              <button style={LIGNE} {...survol} onClick={() => { setOpen(false); ouvrirAide() }}>
                <LifeBuoy size={14} style={ICONE} /> {LIBELLE_AIDE_IDEES}
              </button>
              <button style={LIGNE} {...survol} onClick={() => aller('/?welcome=1')}>
                <RotateCcw size={14} style={ICONE} /> Revoir le parcours
              </button>
            </div>
            <button
              onClick={handleSignOut}
              style={{ ...LIGNE, color: '#ef4444' }}
              onMouseEnter={e => (e.currentTarget.style.background = 'rgba(239,68,68,0.08)')}
              onMouseLeave={e => (e.currentTarget.style.background = 'none')}
            >
              <LogOut size={14} style={{ flexShrink: 0 }} /> Se déconnecter
            </button>
          </div>
        </>
      )}
    </div>
  )
}
