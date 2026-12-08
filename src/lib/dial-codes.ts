/** Country codes for phone numbers: Slovenia first, then its neighbours, then by country. A number typed with + keeps its own. */
export const DIAL_CODES: [country: string, code: string][] = [
  ['SI', '+386'], ['AT', '+43'], ['IT', '+39'], ['HR', '+385'], ['HU', '+36'],
  ['AL', '+355'], ['AU', '+61'], ['BA', '+387'], ['BE', '+32'], ['BG', '+359'], ['CA', '+1'], ['CH', '+41'], ['CY', '+357'], ['CZ', '+420'], ['DE', '+49'],
  ['DK', '+45'], ['EE', '+372'], ['ES', '+34'], ['FI', '+358'], ['FR', '+33'], ['GB', '+44'], ['GR', '+30'], ['IE', '+353'], ['IL', '+972'], ['IS', '+354'],
  ['LT', '+370'], ['LU', '+352'], ['LV', '+371'], ['ME', '+382'], ['MK', '+389'], ['MT', '+356'], ['NL', '+31'], ['NO', '+47'], ['PL', '+48'], ['PT', '+351'],
  ['RO', '+40'], ['RS', '+381'], ['SE', '+46'], ['SK', '+421'], ['TR', '+90'], ['UA', '+380'], ['US', '+1'], ['XK', '+383'],
]
