import type { Place } from './models'

export const HOME_CHILL_ID = 'home-chill'

export const HOME_CHILL: Place = {
  id: HOME_CHILL_ID,
  title: 'Домашний чилл',
  description:
    'Вечер, когда никуда не едете. Плед, чай и что-нибудь простое поесть: ужин, бутерброды или то, что уже есть дома. Это место без маршрута и билета. Подходит, когда окно короткое, поздно или просто хочется остаться вдвоём.',
  category: 'дома',
  address: 'Дома',
  lat: null,
  lng: null,
  photoUrl:
    'https://upload.wikimedia.org/wikipedia/commons/thumb/b/bf/Cozy_Den_%28Unsplash%29.jpg/1280px-Cozy_Den_%28Unsplash%29.jpg',
  priceLevel: 0,
  tags: ['дом', 'вечер'],
  visits: [],
  createdAt: null,
}
