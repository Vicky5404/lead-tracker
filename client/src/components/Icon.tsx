const ICON_PATHS = {
  brand: 'M4 5h16l-6 7.5V19l-4-2v-4.5z',
  plus: 'M12 5v14M5 12h14',
  inbox: 'M3 13h5l1.5 3h5L16 13h5M5.5 5h13L21 13v6H3v-6z',
  search: 'M11 4a7 7 0 1 0 0 14 7 7 0 0 0 0-14zM16 16l4.5 4.5',
  alert: 'M12 8v5M12 16.5v.01M12 3a9 9 0 1 0 0 18 9 9 0 0 0 0-18z',
} as const;

type IconProps = { name: keyof typeof ICON_PATHS };

// Always decorative: the text beside an icon carries the meaning.
export function Icon({ name }: IconProps) {
  return (
    <svg className="icon" viewBox="0 0 24 24" aria-hidden="true" focusable="false">
      <path d={ICON_PATHS[name]} />
    </svg>
  );
}
