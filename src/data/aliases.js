// Curated pool of pseudonymous handles. Students never type their own name —
// they are assigned an [Adjective Animal] pair that sticks for the calendar
// month, so karma and handoff history stay attributable without being public.
export const ALIAS_POOL = [
  'Nervous Heron',
  'Tactical Otter',
  'Damp Capybara',
  'Punctual Badger',
  'Sleepy Pelican',
  'Civic Marmot',
  'Gallant Ferret',
  'Anxious Ibis',
  'Steady Hedgehog',
  'Mild Lemur',
  'Furtive Wombat',
  'Earnest Puffin',
  'Lofty Axolotl',
  'Brisk Tapir',
  'Humble Quokka',
  'Wistful Narwhal',
  'Prompt Meerkat',
  'Sturdy Pangolin',
  'Curious Stoat',
  'Solemn Manatee',
]

export const CLASS_YEARS = ['27', '28', '29']

export function displayName(user) {
  if (!user) return 'Someone'
  return `${user.alias} '${user.year}`
}
