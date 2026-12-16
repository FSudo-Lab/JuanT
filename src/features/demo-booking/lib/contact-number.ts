import parsePhoneNumber, { getCountries, getCountryCallingCode, isSupportedCountry } from 'libphonenumber-js/min'

export type DemoContactCountry = { code: string; label: string }

const countryNames = new Intl.DisplayNames('en', { type: 'region' })
const byName = new Intl.Collator('en')

export const demoContactCountries: DemoContactCountry[] = getCountries()
  .map(code => ({ code, name: countryNames.of(code) ?? code, prefix: '+' + getCountryCallingCode(code) }))
  .sort((first, second) => byName.compare(first.name, second.name))
  .map(({ code, name, prefix }) => ({ code, label: name + ' (' + prefix + ')' }))

export function normalizeDemoContactNumber(number: string, country: FormDataEntryValue | null) {
  // Earlier versions of the booking form submitted the validated number by itself.
  if (country === null) return number
  if (typeof country !== 'string' || !isSupportedCountry(country)) return null

  const parsed = parsePhoneNumber(number, { defaultCountry: country, extract: false })
  return parsed?.isPossible() && /^\+[1-9]\d{6,14}$/.test(parsed.number) ? parsed.number : null
}
