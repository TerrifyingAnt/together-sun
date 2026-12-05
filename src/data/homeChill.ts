import type { Place } from './models'

export const HOME_CHILL_ID = 'home-chill'

export const HOME_CHILL: Place = {
  id: HOME_CHILL_ID,
  title: 'Домашний чилл',
  description:
    'Никуда не ехать. Плед, чай и вечер дома. Влезает в любое общее окно, даже в короткое с 21:00 до 23:00.',
  category: 'дома',
  address: 'Дома',
  lat: null,
  lng: null,
  photoUrl: '',
  priceLevel: 0,
  tags: ['дом', 'вечер'],
  visits: [],
  createdAt: null,
}
