import { useNavigate } from 'react-router-dom'
import type { ModuleAction } from '../../app/navigation'
import { Button } from '../ui/Button'

/** Page-level actions from the navigation config, filtered by role before they get here. */
export function ActionButtons({ actions }: { actions: ModuleAction[] }) {
  const navigate = useNavigate()
  return (
    <>
      {actions.map((a) => (
        <Button key={a.label} variant={a.variant ?? 'secondary'} icon={a.icon} onClick={() => navigate(a.to)}>
          {a.label}
        </Button>
      ))}
    </>
  )
}
