import { Icon } from '../../shared/ui/Icon'

export function SearchBox({ value, onChange, placeholder }: { value: string; onChange: (value: string) => void; placeholder: string }) {
  return (
    <label className="search-box">
      <Icon name="search" />
      <input aria-label="Rechercher" placeholder={placeholder} value={value} onChange={e => onChange(e.target.value)} />
      <span className="search-hint">Explorer ton univers</span>
    </label>
  )
}
