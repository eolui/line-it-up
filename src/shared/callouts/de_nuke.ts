import { area, crop, place, spot, type CalloutLevel } from './types'

export const de_nuke: CalloutLevel[] = [
  {
    radar: 'de_nuke',
    label: 'Upper',
    area: crop(5, 26, 98.5, 76.5),
    callouts: [
      area('A Site', 57.2, 51.6),
      area('Ramp', 57, 38.6),
      area('Lobby', 47.4, 53),
      area('Outside', 56.5, 68),
      area('Garage', 73.8, 68),
      area('Silo', 49.2, 63.5),
      area('T Spawn', 20.5, 54.6),
      area('CT Spawn', 82, 46.3),
      place('Heaven /\nHell', 65.4, 46.4),
      place('Lockers', 65.8, 50.4),
      place('Hut', 53.6, 54.6),
      place('Squeaky', 48, 58.4),
      place('Trophy', 49.6, 47),
      spot('Radio', 45.8, 47, -90),
      place('Mini', 57.6, 63.5),
      place('Control', 50.5, 40.8),
      place('Secret', 67.2, 72.2),
      place('T Outside', 42.6, 65, 57),
      spot('Headshot', 57, 28.9),
      spot('Big Box', 55, 36),
      spot('Boost', 54, 42.8),
      spot('Rafters', 57, 45.2),
      spot('Mustang', 53, 48.6, -90),
      spot('Bridge', 61.6, 51, -90),
      spot('Tetris', 55.8, 57),
      spot('Vent', 54.4, 60.4),
      spot('T Red', 57, 71.5),
      spot('CT Red', 66.7, 62, 76),
      spot('CT Box', 73.7, 51.4),
      spot('SWAT', 89.4, 44.9),
      spot('Truck', 33.2, 57.2)
    ]
  },
  {
    radar: 'de_nuke_lower',
    label: 'Lower',
    area: crop(47, 26, 73, 76.5),
    callouts: [
      area('B Site', 57, 53.4),
      area('Ramp', 57, 34),
      area('Tunnels', 67, 67),
      place('Bottom\nRamp', 57, 39),
      place('Command', 65.7, 49.2),
      spot('Double\nDoors', 63, 54.2),
      place('Decon', 51, 60.8),
      place('Vents', 57.6, 60.2),
      place('Back Vents', 56.6, 63),
      place('Secret', 69.2, 73.8),
      spot('Headshot', 57, 28.9),
      spot('Dark', 59.9, 46.4, -90),
      spot('Window', 61.8, 45.9, -90),
      spot('Rafters', 53.3, 49, -90),
      spot('Silo', 57.1, 56.8),
      spot('Single\nDoor', 52.4, 58)
    ]
  }
]
