import { useId, useState } from 'react'
import { Button } from '../../../components/ui/Button'
import { RadioGroup } from '../../../components/ui/Choice'
import { Input, Select } from '../../../components/ui/Input'
import { communityOf } from '../../../domain/community'
import { formatCount } from '../../../domain/format'
import type { CommunityPlan, IdeaHub, ParticipantRole } from '../../../domain/types'
import { DISTRIBUTION_LISTS, DISTRIBUTION_LIST_BY_ID, PEOPLE, PERSON_BY_ID } from '../../../mock/catalog'
import { Icon } from '../../../components/icons/Icon'

type Mode = 'individual' | 'list' | 'group'
const ROLES: ParticipantRole[] = ['Voter', 'Ideator', 'Both']
const ROLE_OPTIONS = ROLES.map((r) => ({ value: r, label: r }))

const TH = 'border-b border-border bg-gray-50 px-3 py-2 text-left text-xs font-semibold text-fg-secondary'
const TD = 'border-b border-border px-3 py-2 text-sm'

function RoleSelect({ value, onChange, label }: { value: ParticipantRole; onChange: (r: ParticipantRole) => void; label: string }) {
  return <Select size="sm" aria-label={label} value={value} onChange={(e) => onChange(e.target.value as ParticipantRole)} options={ROLE_OPTIONS} className="w-32" />
}

function RemoveButton({ label, onClick }: { label: string; onClick: () => void }) {
  return (
    <button type="button" aria-label={label} onClick={onClick} className="rounded p-1 text-fg-muted hover:bg-gray-100 hover:text-danger-700">
      <Icon name="trash" size={15} />
    </button>
  )
}

/** Step 3: add the people who can take part, as individuals, distribution lists or groups, each with a role. */
export function ParticipantPicker({ hub, update }: { hub: IdeaHub; update: (patch: Partial<IdeaHub>) => void }) {
  const community = communityOf(hub)
  const set = (patch: Partial<CommunityPlan>) => update({ community: { ...community, ...patch } })
  const [mode, setMode] = useState<Mode>('individual')
  const [query, setQuery] = useState('')
  const [role, setRole] = useState<ParticipantRole>('Voter')
  const [listId, setListId] = useState('')
  const [groupName, setGroupName] = useState('')
  const [error, setError] = useState('')
  const datalistId = useId()

  const switchMode = (m: Mode) => {
    setMode(m)
    setError('')
    setQuery('')
  }
  const findPerson = () => PEOPLE.find((p) => p.name.toLowerCase() === query.trim().toLowerCase())

  const add = () => {
    setError('')
    if (mode === 'list') {
      if (!listId) return setError('Choose a distribution list.')
      if (community.lists.some((l) => l.listId === listId)) return setError('That list is already added. Change its role in the table.')
      set({ lists: [...community.lists, { listId, role }] })
      setListId('')
      return
    }
    const person = findPerson()
    if (!person) return setError('Choose an employee from the suggestions.')
    if (mode === 'individual') {
      if (community.individuals.some((i) => i.personId === person.id)) return setError(`${person.name} is already added.`)
      set({ individuals: [...community.individuals, { personId: person.id, role }] })
    } else {
      const group = groupName.trim()
      if (!group) return setError('Give the group a name.')
      if (community.groupRows.some((r) => r.group.toLowerCase() === group.toLowerCase() && r.personId === person.id)) return setError(`${person.name} is already in ${group}.`)
      set({ groupRows: [...community.groupRows, { id: `gr-${Date.now().toString(36)}-${community.groupRows.length}`, group, personId: person.id, role }] })
    }
    setQuery('')
  }

  // Sl No numbers each distinct group in the order it was created.
  const groupNames = Array.from(new Set(community.groupRows.map((r) => r.group)))

  return (
    <section aria-label="Eligible participants" className="space-y-4">
      <h3 className="text-sm font-semibold">Eligible participant type</h3>
      <RadioGroup
        name="participant-type"
        value={mode}
        onChange={(v) => switchMode(v as Mode)}
        direction="horizontal"
        options={[
          { value: 'individual', label: 'Add individual' },
          { value: 'list', label: 'Add distribution list' },
          { value: 'group', label: 'Create group' },
        ]}
      />

      <div className="overflow-x-auto rounded-lg border border-border bg-white">
        {mode === 'individual' && (
          <table className="w-full border-collapse">
            <thead>
              <tr>
                <th className={TH}>Employee Name</th>
                <th className={TH}>Role</th>
                <th className={TH}><span className="sr-only">Remove</span></th>
              </tr>
            </thead>
            <tbody>
              {community.individuals.length === 0 && (
                <tr><td colSpan={3} className={`${TD} text-fg-muted`}>No individuals added yet.</td></tr>
              )}
              {community.individuals.map((i) => (
                <tr key={i.personId}>
                  <td className={TD}>{PERSON_BY_ID[i.personId]?.name ?? i.personId}</td>
                  <td className={TD}>
                    <RoleSelect label={`Role for ${PERSON_BY_ID[i.personId]?.name}`} value={i.role} onChange={(r) => set({ individuals: community.individuals.map((x) => (x.personId === i.personId ? { ...x, role: r } : x)) })} />
                  </td>
                  <td className={`${TD} w-10`}><RemoveButton label={`Remove ${PERSON_BY_ID[i.personId]?.name}`} onClick={() => set({ individuals: community.individuals.filter((x) => x.personId !== i.personId) })} /></td>
                </tr>
              ))}
            </tbody>
          </table>
        )}

        {mode === 'list' && (
          <table className="w-full border-collapse">
            <thead>
              <tr>
                <th className={TH}>Distribution list</th>
                <th className={TH}>Members</th>
                <th className={TH}>Role</th>
                <th className={TH}><span className="sr-only">Remove</span></th>
              </tr>
            </thead>
            <tbody>
              {community.lists.length === 0 && (
                <tr><td colSpan={4} className={`${TD} text-fg-muted`}>No distribution lists added yet.</td></tr>
              )}
              {community.lists.map((l) => (
                <tr key={l.listId}>
                  <td className={TD}>{DISTRIBUTION_LIST_BY_ID[l.listId]?.name ?? l.listId}</td>
                  <td className={`${TD} tabular`}>{formatCount(DISTRIBUTION_LIST_BY_ID[l.listId]?.members ?? 0)}</td>
                  <td className={TD}>
                    <RoleSelect label={`Role for ${DISTRIBUTION_LIST_BY_ID[l.listId]?.name}`} value={l.role} onChange={(r) => set({ lists: community.lists.map((x) => (x.listId === l.listId ? { ...x, role: r } : x)) })} />
                  </td>
                  <td className={`${TD} w-10`}><RemoveButton label={`Remove ${DISTRIBUTION_LIST_BY_ID[l.listId]?.name}`} onClick={() => set({ lists: community.lists.filter((x) => x.listId !== l.listId) })} /></td>
                </tr>
              ))}
            </tbody>
          </table>
        )}

        {mode === 'group' && (
          <table className="w-full border-collapse">
            <thead>
              <tr>
                <th className={TH}>Sl No</th>
                <th className={TH}>Group</th>
                <th className={TH}>Name</th>
                <th className={TH}>Role</th>
                <th className={TH}><span className="sr-only">Remove</span></th>
              </tr>
            </thead>
            <tbody>
              {community.groupRows.length === 0 && (
                <tr><td colSpan={5} className={`${TD} text-fg-muted`}>No groups created yet.</td></tr>
              )}
              {community.groupRows.map((r) => (
                <tr key={r.id}>
                  <td className={`${TD} tabular`}>{groupNames.indexOf(r.group) + 1}</td>
                  <td className={TD}>{r.group}</td>
                  <td className={TD}>{PERSON_BY_ID[r.personId]?.name ?? r.personId}</td>
                  <td className={TD}>
                    <RoleSelect label={`Role for ${PERSON_BY_ID[r.personId]?.name} in ${r.group}`} value={r.role} onChange={(role2) => set({ groupRows: community.groupRows.map((x) => (x.id === r.id ? { ...x, role: role2 } : x)) })} />
                  </td>
                  <td className={`${TD} w-10`}><RemoveButton label={`Remove ${PERSON_BY_ID[r.personId]?.name} from ${r.group}`} onClick={() => set({ groupRows: community.groupRows.filter((x) => x.id !== r.id) })} /></td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
      </div>

      <div className="space-y-3">
        <div className="grid gap-3 sm:grid-cols-[1fr_12rem]">
          {mode === 'group' && (
            <Input aria-label="Group name" placeholder="Group name" value={groupName} onChange={(e) => setGroupName(e.target.value)} className="sm:col-span-2" />
          )}
          {mode === 'list' ? (
            <Select
              aria-label="Distribution list"
              value={listId}
              onChange={(e) => setListId(e.target.value)}
              placeholder="Select a distribution list"
              options={DISTRIBUTION_LISTS.map((d) => ({ value: d.id, label: `${d.name} (${formatCount(d.members)})` }))}
            />
          ) : (
            <>
              <Input aria-label="Search employee name" list={datalistId} placeholder="Search employee name" value={query} onChange={(e) => setQuery(e.target.value)} />
              <datalist id={datalistId}>
                {PEOPLE.map((p) => (
                  <option key={p.id} value={p.name}>{p.title}</option>
                ))}
              </datalist>
            </>
          )}
          <Select aria-label="Role" value={role} onChange={(e) => setRole(e.target.value as ParticipantRole)} options={ROLE_OPTIONS} />
        </div>
        {error && <p role="alert" className="text-sm text-danger-700">{error}</p>}
        <Button type="button" variant="primary" icon="plus" className="w-full" onClick={add}>
          Add
        </Button>
      </div>
    </section>
  )
}
