import { useNavigate } from 'react-router-dom'
import { Alert } from '../../components/ui/Feedback'
import { formatDate } from '../../domain/dates'
import type { IdeaRecord } from '../../domain/idea'
import { useAllDemands, useIdeaDecisions } from '../../store/decisionStore'

/** The latest business decision, shown on the idea page so the ideator sees the rationale (BR-DEC-03). */
export function DecisionNotice({ idea }: { idea: IdeaRecord }) {
  const last = useIdeaDecisions(idea.id).at(-1)
  const demand = useAllDemands().find((d) => d.ideaId === idea.id)
  const navigate = useNavigate()
  if (!last || last.toStatus !== idea.status) return null
  const when = `${last.by}, ${formatDate(last.at)}`
  switch (last.kind) {
    case 'RequestInfo':
      return (
        <Alert tone="warning" className="mb-[var(--layout-gap)]" title={`More information requested${last.respondBy ? ` by ${formatDate(last.respondBy)}` : ''}`}>
          “{last.rationale}” ({when}). Update the idea and resubmit it; it goes back to the Decision Maker.
        </Alert>
      )
    case 'Accept':
      return (
        <Alert tone="success" className="mb-[var(--layout-gap)]" title={demand ? `Accepted · demand ${demand.id} raised` : 'Accepted · eligible for demand creation'}>
          “{last.rationale}” ({when}).{' '}
          {demand && (
            <button type="button" className="font-medium text-link hover:underline" onClick={() => navigate('/portfolio')}>
              See it in the Innovation Portfolio
            </button>
          )}
        </Alert>
      )
    case 'Reject':
      return <Alert tone="danger" className="mb-[var(--layout-gap)]" title="Not accepted">“{last.rationale}” ({when})</Alert>
    case 'Park':
      return <Alert tone="info" className="mb-[var(--layout-gap)]" title={`Parked${last.reviewOn ? ` until ${formatDate(last.reviewOn)}` : ''}`}>“{last.rationale}” ({when})</Alert>
    case 'Merge':
      return (
        <Alert tone="info" className="mb-[var(--layout-gap)]" title={`Merged into ${last.mergedInto}`}>
          “{last.rationale}” ({when}).{' '}
          <button type="button" className="font-medium text-link hover:underline" onClick={() => navigate(`/ideas/${last.mergedInto}`)}>
            Open {last.mergedInto}
          </button>
        </Alert>
      )
  }
}
