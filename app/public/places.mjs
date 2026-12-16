// Birth places offered in the beta form. Coordinates are city-centre values
// (about 1 km), which is enough for the ascendant at city level. Shared by the
// browser form and the server so both use the same list.
export const BIRTH_PLACES = [
  { id: 'bangkok', th: 'กรุงเทพมหานคร', latitude: 13.7563, longitude: 100.5018 },
  { id: 'nonthaburi', th: 'นนทบุรี', latitude: 13.8621, longitude: 100.5144 },
  { id: 'samut-prakan', th: 'สมุทรปราการ', latitude: 13.5991, longitude: 100.5998 },
  { id: 'pathum-thani', th: 'ปทุมธานี', latitude: 14.0208, longitude: 100.5250 },
  { id: 'ayutthaya', th: 'พระนครศรีอยุธยา', latitude: 14.3532, longitude: 100.5689 },
  { id: 'nakhon-pathom', th: 'นครปฐม', latitude: 13.8199, longitude: 100.0622 },
  { id: 'ratchaburi', th: 'ราชบุรี', latitude: 13.5283, longitude: 99.8134 },
  { id: 'chon-buri', th: 'ชลบุรี', latitude: 13.3611, longitude: 100.9847 },
  { id: 'pattaya', th: 'พัทยา', latitude: 12.9236, longitude: 100.8825 },
  { id: 'rayong', th: 'ระยอง', latitude: 12.6814, longitude: 101.2816 },
  { id: 'hua-hin', th: 'หัวหิน', latitude: 12.5684, longitude: 99.9577 },
  { id: 'chiang-mai', th: 'เชียงใหม่', latitude: 18.7883, longitude: 98.9853 },
  { id: 'chiang-rai', th: 'เชียงราย', latitude: 19.9105, longitude: 99.8406 },
  { id: 'lampang', th: 'ลำปาง', latitude: 18.2888, longitude: 99.4909 },
  { id: 'phitsanulok', th: 'พิษณุโลก', latitude: 16.8211, longitude: 100.2659 },
  { id: 'nakhon-sawan', th: 'นครสวรรค์', latitude: 15.7047, longitude: 100.1372 },
  { id: 'nakhon-ratchasima', th: 'นครราชสีมา', latitude: 14.9799, longitude: 102.0977 },
  { id: 'khon-kaen', th: 'ขอนแก่น', latitude: 16.4322, longitude: 102.8236 },
  { id: 'udon-thani', th: 'อุดรธานี', latitude: 17.4138, longitude: 102.7872 },
  { id: 'ubon-ratchathani', th: 'อุบลราชธานี', latitude: 15.2287, longitude: 104.8564 },
  { id: 'surat-thani', th: 'สุราษฎร์ธานี', latitude: 9.1382, longitude: 99.3215 },
  { id: 'nakhon-si-thammarat', th: 'นครศรีธรรมราช', latitude: 8.4304, longitude: 99.9631 },
  { id: 'phuket', th: 'ภูเก็ต', latitude: 7.8804, longitude: 98.3923 },
  { id: 'krabi', th: 'กระบี่', latitude: 8.0863, longitude: 98.9063 },
  { id: 'hat-yai', th: 'หาดใหญ่', latitude: 7.0086, longitude: 100.4747 },
  { id: 'songkhla', th: 'สงขลา', latitude: 7.1898, longitude: 100.5951 },
].map((place) => ({ ...place, timeZone: 'Asia/Bangkok' }));

export function findBirthPlace(id) {
  return BIRTH_PLACES.find((place) => place.id === id) || null;
}
