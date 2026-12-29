import { area, crop, place, spot, type CalloutLevel } from './types'

export const de_train: CalloutLevel[] = [
  {
    radar: 'de_train',
    label: 'Upper',
    area: crop(2, 6, 99.5, 94),
    callouts: [
      area('A Site', 60, 48.2),
      area('Ivy', 80.8, 25),
      area('B Site', 68, 81),
      area('T Spawn', 14, 17),
      area('CT Spawn', 91.2, 79),
      place('Alley', 57.4, 12.6),
      place('Brown Halls', 32.2, 44, -90),
      place('Showers', 40.8, 48, -90),
      place('Popdog', 45.8, 58.8),
      place('Camera', 84, 38.6),
      place('Old Bomb', 84.4, 53),
      place('CT Stairs', 95.8, 66, -90),
      place('Z Connector', 66.2, 65),
      place('B Halls', 31.8, 78, -90),
      place('B Ramp', 38.2, 70.8),
      place('Upper B', 47.2, 91),
      place('Catwalk', 65.4, 91.2),
      place('Sidewalk', 54.4, 70.8),
      spot('Dumpster', 45.4, 17.8),
      spot('T Stairs', 33, 23.6),
      spot('Kitchen', 37.6, 29.8),
      spot('Red', 52.7, 43.8, -14),
      spot('Yellow', 68.2, 38.7),
      spot('E Box', 51.1, 50.2),
      spot('Blue', 53.4, 74.7),
      spot('Red', 69, 74.7),
      spot('Bomb Train', 54.4, 81),
      spot('Oil', 61.3, 87)
    ]
  },
  {
    radar: 'de_train_lower',
    label: 'Lower',
    area: crop(22.5, 13, 50, 66),
    callouts: [
      area('A Main', 38, 38.5),
      place('Underpass', 36, 58.2),
      place('Popdog', 45.8, 58.8),
      spot('Dumpster', 45.4, 17.8),
      spot('T Stairs', 33, 23.6)
    ]
  }
]
