import { area, crop, place, spot, type CalloutLevel } from './types'

export const de_cbble: CalloutLevel[] = [
  {
    radar: 'de_cbble',
    label: 'Cobblestone',
    area: crop(2, 0, 94, 98),
    callouts: [
      area('A Site', 19.4, 87),
      area('B Site', 78.8, 70),
      area('Courtyard', 28.5, 31),
      area('A Long', 7.6, 56, -72),
      area('Mid', 29, 52.4),
      area('B Halls', 59.6, 45),
      area('Connector', 46.4, 78),
      area('CT Spawn', 28.4, 87, -90),
      area('T Spawn', 57.4, 7),
      place('A Ramp', 28.2, 66.4),
      place('Underpass', 27.8, 60.4),
      place('Side Hall', 41.6, 45),
      place('Crypt', 52.6, 22, -90),
      place('Tower', 46.6, 3.4),
      place('B Main', 71.4, 59),
      place('B Plat', 85.6, 59),
      place('Drop', 57.6, 60, -90),
      place('Drop Room', 58.2, 68.6),
      place('B Long', 62.6, 76),
      spot('Truck', 24, 77.4, 55),
      spot('Balcony', 37.6, 84, 75)
    ]
  }
]
