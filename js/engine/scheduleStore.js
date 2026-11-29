/**
 * KRL Density MVP - Official Schedule Storage & Search Module
 * Berdasarkan Jadwal Resmi KAI Commuter Relasi Yogyakarta–Palur (Pembaruan 2 Juni 2026 / Gapeka 2023)
 * 
 * SUMBER RESMI:
 * PT Kereta Commuter Indonesia (KAI Commuter) - Wilayah 6 Yogyakarta
 * Relasi: Yogyakarta (YK) ⇄ Palur (PL) melintasi 13 Stasiun
 * Seluruh nomor kereta, jam keberangkatan, dan jam kedatangan adalah data resmi terpublikasi.
 * Catatan: Status tingkat kepadatan gerbong adalah data estimasi simulasi prototipe akademik.
 */
(function (root, factory) {
  if (typeof module === 'object' && module.exports) {
    module.exports = factory(
      require('../config/constants'),
      require('../config/presets')
    );
  } else {
    root.KRL = root.KRL || {};
    root.KRL.ScheduleStore = factory(
      root.KRL.Constants,
      root.KRL.Presets
    );
  }
})(typeof self !== 'undefined' ? self : this, function (Constants, Presets) {
  'use strict';

  var STORAGE_KEY = (Constants && Constants.STORAGE_KEYS && Constants.STORAGE_KEYS.SCHEDULES) || 'krl_density_schedules';
  var ACTIVE_ID_KEY = (Constants && Constants.STORAGE_KEYS && Constants.STORAGE_KEYS.ACTIVE_SCHEDULE_ID) || 'krl_density_active_schedule_id';
  var DATA_VERSION_KEY = 'krl_density_schedule_version_2026_06_02';

  // 13 Stasiun Resmi Sesuai Ketentuan PRD (Barat ke Timur)
  var STATIONS = (Constants && Constants.STATIONS) || [
    'Yogyakarta', 'Lempuyangan', 'Maguwo', 'Brambanan', 'Srowot',
    'Klaten', 'Ceper', 'Delanggu', 'Gawok', 'Purwosari',
    'Solo Balapan', 'Solo Jebres', 'Palur'
  ];

  var STATION_DETAILS = (Constants && Constants.STATION_DETAILS) || [
    { code: 'YK', name: 'Yogyakarta', alias: 'Tugu', city: 'Kota Yogyakarta', isTransit: true, transitDesc: 'Transit Bandara YIA & KA Jarak Jauh', order: 0 },
    { code: 'LPN', name: 'Lempuyangan', alias: 'Lempuyangan', city: 'Kota Yogyakarta', isTransit: true, transitDesc: 'Stasiun Antarmoda & KA Jarak Jauh', order: 1 },
    { code: 'MGW', name: 'Maguwo', alias: 'Bandara Adisutjipto', city: 'Kab. Sleman', isTransit: false, isAirport: true, transitDesc: 'Akses Bandara Adisutjipto', order: 2 },
    { code: 'BRN', altCode: 'BBN', name: 'Brambanan', alias: 'Prambanan', city: 'Kab. Klaten', isTransit: false, transitDesc: '', order: 3 },
    { code: 'SWT', name: 'Srowot', alias: 'Srowot', city: 'Kab. Klaten', isTransit: false, transitDesc: '', order: 4 },
    { code: 'KT', name: 'Klaten', alias: 'Klaten', city: 'Kab. Klaten', isTransit: true, transitDesc: 'Stasiun Antarmoda & KA Jarak Jauh', order: 5 },
    { code: 'CE', name: 'Ceper', alias: 'Ceper', city: 'Kab. Klaten', isTransit: false, transitDesc: '', order: 6 },
    { code: 'DL', name: 'Delanggu', alias: 'Delanggu', city: 'Kab. Klaten', isTransit: false, transitDesc: '', order: 7 },
    { code: 'GW', name: 'Gawok', alias: 'Gawok', city: 'Kab. Sukoharjo', isTransit: false, transitDesc: '', order: 8 },
    { code: 'PWS', name: 'Purwosari', alias: 'Purwosari', city: 'Kota Surakarta', isTransit: true, transitDesc: 'Stasiun Percabangan & KA Batara Kresna', order: 9 },
    { code: 'SLO', name: 'Solo Balapan', alias: 'Balapan', city: 'Kota Surakarta', isTransit: true, transitDesc: 'Transit KA Bandara BIAS & KA Jarak Jauh', order: 10 },
    { code: 'SK', name: 'Solo Jebres', alias: 'Jebres', city: 'Kota Surakarta', isTransit: true, transitDesc: 'Stasiun Cagar Budaya & KA Jarak Jauh', order: 11 },
    { code: 'PL', name: 'Palur', alias: 'Palur', city: 'Kab. Karanganyar', isTransit: false, transitDesc: 'Terminus Timur', order: 12 }
  ];

  /* ==========================================================================
     DATASET JADWAL RESMI COMMUTER LINE YOGYAKARTA–PALUR
     Pembaruan: 2 Juni 2026 (Grafik Perjalanan Kereta Api Resmi KAI Commuter)
     ========================================================================== */

  // Helper pembuat array gerbong awal
  function createDefaultCarriages(scenario) {
    var pass = (Presets && Presets.getDeterministicPassengers) ? 
      Presets.getDeterministicPassengers(scenario || 'LOW', 0) : 
      { K1: 100, K2: 120, K3: 130, K4: 150, K5: 160, K6: 180 };

    var ids = (Constants && Constants.CARRIAGE_IDS) || ['K1', 'K2', 'K3', 'K4', 'K5', 'K6'];
    var cap = (Constants && Constants.CAPACITY_PER_CARRIAGE) || 250;

    return ids.map(function (cid) {
      return {
        carriage_id: cid,
        passenger_count: pass[cid] || 120,
        assumed_capacity: cap,
        source_type: 'SIMULATION'
      };
    });
  }

  // 1. Relasi Palur ➔ Yogyakarta (Arah Barat — KA Nomor Ganjil)
  var OFFICIAL_WESTBOUND_SCHEDULES = [
    {
      id: 'ka-701',
      trainCode: '#701',
      trainNumber: 'KA 701',
      displayTrainName: 'COMMUTER LINE YOGYAKARTA',
      direction: 'Palur → Yogyakarta',
      originStation: 'Palur',
      destinationStation: 'Yogyakarta',
      departureTime: '05:00',
      arrivalTime: '06:23',
      isFacultative: false,
      scenario: 'LOW',
      trainsetId: 'TS-KRL-01',
      tripId: 'TRIP-701',
      stops: [
        { name: 'Palur', code: 'PL', time: '05:00' },
        { name: 'Solo Jebres', code: 'SK', time: '05:06' },
        { name: 'Solo Balapan', code: 'SLO', time: '05:13' },
        { name: 'Purwosari', code: 'PWS', time: '05:18' },
        { name: 'Gawok', code: 'GW', time: '05:26' },
        { name: 'Delanggu', code: 'DL', time: '05:32' },
        { name: 'Ceper', code: 'CE', time: '05:39' },
        { name: 'Klaten', code: 'KT', time: '05:47' },
        { name: 'Srowot', code: 'SWT', time: '05:54' },
        { name: 'Brambanan', code: 'BRN', time: '06:01' },
        { name: 'Maguwo', code: 'MGW', time: '06:09' },
        { name: 'Lempuyangan', code: 'LPN', time: '06:19' },
        { name: 'Yogyakarta', code: 'YK', time: '06:23' }
      ]
    },
    {
      id: 'ka-711',
      trainCode: '#711',
      trainNumber: 'KA 711',
      displayTrainName: 'COMMUTER LINE YOGYAKARTA',
      direction: 'Palur → Yogyakarta',
      originStation: 'Palur',
      destinationStation: 'Yogyakarta',
      departureTime: '06:05',
      arrivalTime: '07:29',
      isFacultative: false,
      scenario: 'MEDIUM',
      trainsetId: 'TS-KRL-02',
      tripId: 'TRIP-711',
      stops: [
        { name: 'Palur', code: 'PL', time: '06:05' },
        { name: 'Solo Jebres', code: 'SK', time: '06:11' },
        { name: 'Solo Balapan', code: 'SLO', time: '06:18' },
        { name: 'Purwosari', code: 'PWS', time: '06:23' },
        { name: 'Gawok', code: 'GW', time: '06:31' },
        { name: 'Delanggu', code: 'DL', time: '06:38' },
        { name: 'Ceper', code: 'CE', time: '06:45' },
        { name: 'Klaten', code: 'KT', time: '06:53' },
        { name: 'Srowot', code: 'SWT', time: '07:00' },
        { name: 'Brambanan', code: 'BRN', time: '07:07' },
        { name: 'Maguwo', code: 'MGW', time: '07:15' },
        { name: 'Lempuyangan', code: 'LPN', time: '07:25' },
        { name: 'Yogyakarta', code: 'YK', time: '07:29' }
      ]
    },
    {
      id: 'ka-721',
      trainCode: '#721',
      trainNumber: 'KA 721',
      displayTrainName: 'COMMUTER LINE YOGYAKARTA',
      direction: 'Palur → Yogyakarta',
      originStation: 'Palur',
      destinationStation: 'Yogyakarta',
      departureTime: '07:15',
      arrivalTime: '08:39',
      isFacultative: false,
      scenario: 'HIGH',
      trainsetId: 'TS-KRL-03',
      tripId: 'TRIP-721',
      stops: [
        { name: 'Palur', code: 'PL', time: '07:15' },
        { name: 'Solo Jebres', code: 'SK', time: '07:21' },
        { name: 'Solo Balapan', code: 'SLO', time: '07:27' },
        { name: 'Purwosari', code: 'PWS', time: '07:32' },
        { name: 'Gawok', code: 'GW', time: '07:40' },
        { name: 'Delanggu', code: 'DL', time: '07:47' },
        { name: 'Ceper', code: 'CE', time: '07:54' },
        { name: 'Klaten', code: 'KT', time: '08:02' },
        { name: 'Srowot', code: 'SWT', time: '08:09' },
        { name: 'Brambanan', code: 'BRN', time: '08:16' },
        { name: 'Maguwo', code: 'MGW', time: '08:24' },
        { name: 'Lempuyangan', code: 'LPN', time: '08:35' },
        { name: 'Yogyakarta', code: 'YK', time: '08:39' }
      ]
    },
    {
      id: 'ka-731a',
      trainCode: '#731A',
      trainNumber: 'KA 731A',
      displayTrainName: 'COMMUTER LINE YOGYAKARTA',
      direction: 'Palur → Yogyakarta',
      originStation: 'Palur',
      destinationStation: 'Yogyakarta',
      departureTime: '07:40',
      arrivalTime: '09:05',
      isFacultative: false,
      scenario: 'HIGH',
      trainsetId: 'TS-KRL-04',
      tripId: 'TRIP-731A',
      stops: [
        { name: 'Palur', code: 'PL', time: '07:40' },
        { name: 'Solo Jebres', code: 'SK', time: '07:46' },
        { name: 'Solo Balapan', code: 'SLO', time: '07:53' },
        { name: 'Purwosari', code: 'PWS', time: '07:58' },
        { name: 'Gawok', code: 'GW', time: '08:06' },
        { name: 'Delanggu', code: 'DL', time: '08:13' },
        { name: 'Ceper', code: 'CE', time: '08:20' },
        { name: 'Klaten', code: 'KT', time: '08:28' },
        { name: 'Srowot', code: 'SWT', time: '08:35' },
        { name: 'Brambanan', code: 'BRN', time: '08:42' },
        { name: 'Maguwo', code: 'MGW', time: '08:50' },
        { name: 'Lempuyangan', code: 'LPN', time: '09:00' },
        { name: 'Yogyakarta', code: 'YK', time: '09:05' }
      ]
    },
    {
      id: 'ka-703',
      trainCode: '#703',
      trainNumber: 'KA 703',
      displayTrainName: 'COMMUTER LINE YOGYAKARTA',
      direction: 'Palur → Yogyakarta',
      originStation: 'Palur',
      destinationStation: 'Yogyakarta',
      departureTime: '08:56',
      arrivalTime: '10:27',
      isFacultative: false,
      scenario: 'MEDIUM',
      trainsetId: 'TS-KRL-01',
      tripId: 'TRIP-703',
      stops: [
        { name: 'Palur', code: 'PL', time: '08:56' },
        { name: 'Solo Jebres', code: 'SK', time: '09:02' },
        { name: 'Solo Balapan', code: 'SLO', time: '09:08' },
        { name: 'Purwosari', code: 'PWS', time: '09:13' },
        { name: 'Gawok', code: 'GW', time: '09:21' },
        { name: 'Delanggu', code: 'DL', time: '09:28' },
        { name: 'Ceper', code: 'CE', time: '09:36' },
        { name: 'Klaten', code: 'KT', time: '09:45' },
        { name: 'Srowot', code: 'SWT', time: '09:55' },
        { name: 'Brambanan', code: 'BRN', time: '10:04' },
        { name: 'Maguwo', code: 'MGW', time: '10:13' },
        { name: 'Lempuyangan', code: 'LPN', time: '10:23' },
        { name: 'Yogyakarta', code: 'YK', time: '10:27' }
      ]
    },
    {
      id: 'ka-723',
      trainCode: '#723',
      trainNumber: 'KA 723',
      displayTrainName: 'COMMUTER LINE YOGYAKARTA',
      direction: 'Palur → Yogyakarta',
      originStation: 'Palur',
      destinationStation: 'Yogyakarta',
      departureTime: '10:40',
      arrivalTime: '11:59',
      isFacultative: false,
      scenario: 'LOW',
      trainsetId: 'TS-KRL-02',
      tripId: 'TRIP-723',
      stops: [
        { name: 'Palur', code: 'PL', time: '10:40' },
        { name: 'Solo Jebres', code: 'SK', time: '10:46' },
        { name: 'Solo Balapan', code: 'SLO', time: '10:53' },
        { name: 'Purwosari', code: 'PWS', time: '10:58' },
        { name: 'Gawok', code: 'GW', time: '11:06' },
        { name: 'Delanggu', code: 'DL', time: '11:13' },
        { name: 'Ceper', code: 'CE', time: '11:20' },
        { name: 'Klaten', code: 'KT', time: '11:28' },
        { name: 'Srowot', code: 'SWT', time: '11:35' },
        { name: 'Brambanan', code: 'BRN', time: '11:42' },
        { name: 'Maguwo', code: 'MGW', time: '11:49' },
        { name: 'Lempuyangan', code: 'LPN', time: '11:55' },
        { name: 'Yogyakarta', code: 'YK', time: '11:59' }
      ]
    },
    {
      id: 'ka-733f',
      trainCode: '#733F',
      trainNumber: 'KA 733F',
      displayTrainName: 'COMMUTER LINE YOGYAKARTA',
      direction: 'Palur → Yogyakarta',
      originStation: 'Palur',
      destinationStation: 'Yogyakarta',
      departureTime: '11:07',
      arrivalTime: '12:30',
      isFacultative: true,
      scenario: 'LOW',
      trainsetId: 'TS-KRL-03',
      tripId: 'TRIP-733F',
      stops: [
        { name: 'Palur', code: 'PL', time: '11:07' },
        { name: 'Solo Jebres', code: 'SK', time: '11:13' },
        { name: 'Solo Balapan', code: 'SLO', time: '11:20' },
        { name: 'Purwosari', code: 'PWS', time: '11:25' },
        { name: 'Gawok', code: 'GW', time: '11:33' },
        { name: 'Delanggu', code: 'DL', time: '11:40' },
        { name: 'Ceper', code: 'CE', time: '11:47' },
        { name: 'Klaten', code: 'KT', time: '11:55' },
        { name: 'Srowot', code: 'SWT', time: '12:02' },
        { name: 'Brambanan', code: 'BRN', time: '12:10' },
        { name: 'Maguwo', code: 'MGW', time: '12:18' },
        { name: 'Lempuyangan', code: 'LPN', time: '12:25' },
        { name: 'Yogyakarta', code: 'YK', time: '12:30' }
      ]
    },
    {
      id: 'ka-713',
      trainCode: '#713',
      trainNumber: 'KA 713',
      displayTrainName: 'COMMUTER LINE YOGYAKARTA',
      direction: 'Palur → Yogyakarta',
      originStation: 'Palur',
      destinationStation: 'Yogyakarta',
      departureTime: '12:10',
      arrivalTime: '13:35',
      isFacultative: false,
      scenario: 'MEDIUM',
      trainsetId: 'TS-KRL-04',
      tripId: 'TRIP-713',
      stops: [
        { name: 'Palur', code: 'PL', time: '12:10' },
        { name: 'Solo Jebres', code: 'SK', time: '12:16' },
        { name: 'Solo Balapan', code: 'SLO', time: '12:23' },
        { name: 'Purwosari', code: 'PWS', time: '12:28' },
        { name: 'Gawok', code: 'GW', time: '12:37' },
        { name: 'Delanggu', code: 'DL', time: '12:44' },
        { name: 'Ceper', code: 'CE', time: '12:51' },
        { name: 'Klaten', code: 'KT', time: '13:00' },
        { name: 'Srowot', code: 'SWT', time: '13:08' },
        { name: 'Brambanan', code: 'BRN', time: '13:16' },
        { name: 'Maguwo', code: 'MGW', time: '13:24' },
        { name: 'Lempuyangan', code: 'LPN', time: '13:31' },
        { name: 'Yogyakarta', code: 'YK', time: '13:35' }
      ]
    },
    {
      id: 'ka-705',
      trainCode: '#705',
      trainNumber: 'KA 705',
      displayTrainName: 'COMMUTER LINE YOGYAKARTA',
      direction: 'Palur → Yogyakarta',
      originStation: 'Palur',
      destinationStation: 'Yogyakarta',
      departureTime: '12:50',
      arrivalTime: '14:12',
      isFacultative: false,
      scenario: 'MEDIUM',
      trainsetId: 'TS-KRL-01',
      tripId: 'TRIP-705',
      stops: [
        { name: 'Palur', code: 'PL', time: '12:50' },
        { name: 'Solo Jebres', code: 'SK', time: '12:56' },
        { name: 'Solo Balapan', code: 'SLO', time: '13:03' },
        { name: 'Purwosari', code: 'PWS', time: '13:08' },
        { name: 'Gawok', code: 'GW', time: '13:16' },
        { name: 'Delanggu', code: 'DL', time: '13:23' },
        { name: 'Ceper', code: 'CE', time: '13:30' },
        { name: 'Klaten', code: 'KT', time: '13:38' },
        { name: 'Srowot', code: 'SWT', time: '13:46' },
        { name: 'Brambanan', code: 'BRN', time: '13:54' },
        { name: 'Maguwo', code: 'MGW', time: '14:01' },
        { name: 'Lempuyangan', code: 'LPN', time: '14:08' },
        { name: 'Yogyakarta', code: 'YK', time: '14:12' }
      ]
    },
    {
      id: 'ka-725',
      trainCode: '#725',
      trainNumber: 'KA 725',
      displayTrainName: 'COMMUTER LINE YOGYAKARTA',
      direction: 'Palur → Yogyakarta',
      originStation: 'Palur',
      destinationStation: 'Yogyakarta',
      departureTime: '13:43',
      arrivalTime: '15:06',
      isFacultative: false,
      scenario: 'LOW',
      trainsetId: 'TS-KRL-02',
      tripId: 'TRIP-725',
      stops: [
        { name: 'Palur', code: 'PL', time: '13:43' },
        { name: 'Solo Jebres', code: 'SK', time: '13:49' },
        { name: 'Solo Balapan', code: 'SLO', time: '13:56' },
        { name: 'Purwosari', code: 'PWS', time: '14:01' },
        { name: 'Gawok', code: 'GW', time: '14:10' },
        { name: 'Delanggu', code: 'DL', time: '14:17' },
        { name: 'Ceper', code: 'CE', time: '14:24' },
        { name: 'Klaten', code: 'KT', time: '14:32' },
        { name: 'Srowot', code: 'SWT', time: '14:40' },
        { name: 'Brambanan', code: 'BRN', time: '14:48' },
        { name: 'Maguwo', code: 'MGW', time: '14:56' },
        { name: 'Lempuyangan', code: 'LPN', time: '15:02' },
        { name: 'Yogyakarta', code: 'YK', time: '15:06' }
      ]
    },
    {
      id: 'ka-715',
      trainCode: '#715',
      trainNumber: 'KA 715',
      displayTrainName: 'COMMUTER LINE YOGYAKARTA',
      direction: 'Palur → Yogyakarta',
      originStation: 'Palur',
      destinationStation: 'Yogyakarta',
      departureTime: '15:35',
      arrivalTime: '16:56',
      isFacultative: false,
      scenario: 'HIGH',
      trainsetId: 'TS-KRL-03',
      tripId: 'TRIP-715',
      stops: [
        { name: 'Palur', code: 'PL', time: '15:35' },
        { name: 'Solo Jebres', code: 'SK', time: '15:41' },
        { name: 'Solo Balapan', code: 'SLO', time: '15:48' },
        { name: 'Purwosari', code: 'PWS', time: '15:53' },
        { name: 'Gawok', code: 'GW', time: '16:01' },
        { name: 'Delanggu', code: 'DL', time: '16:08' },
        { name: 'Ceper', code: 'CE', time: '16:15' },
        { name: 'Klaten', code: 'KT', time: '16:23' },
        { name: 'Srowot', code: 'SWT', time: '16:30' },
        { name: 'Brambanan', code: 'BRN', time: '16:38' },
        { name: 'Maguwo', code: 'MGW', time: '16:46' },
        { name: 'Lempuyangan', code: 'LPN', time: '16:52' },
        { name: 'Yogyakarta', code: 'YK', time: '16:56' }
      ]
    },
    {
      id: 'ka-707',
      trainCode: '#707',
      trainNumber: 'KA 707',
      displayTrainName: 'COMMUTER LINE YOGYAKARTA',
      direction: 'Palur → Yogyakarta',
      originStation: 'Palur',
      destinationStation: 'Yogyakarta',
      departureTime: '16:35',
      arrivalTime: '17:55',
      isFacultative: false,
      scenario: 'HIGH',
      trainsetId: 'TS-KRL-04',
      tripId: 'TRIP-707',
      stops: [
        { name: 'Palur', code: 'PL', time: '16:35' },
        { name: 'Solo Jebres', code: 'SK', time: '16:41' },
        { name: 'Solo Balapan', code: 'SLO', time: '16:48' },
        { name: 'Purwosari', code: 'PWS', time: '16:53' },
        { name: 'Gawok', code: 'GW', time: '17:01' },
        { name: 'Delanggu', code: 'DL', time: '17:08' },
        { name: 'Ceper', code: 'CE', time: '17:15' },
        { name: 'Klaten', code: 'KT', time: '17:23' },
        { name: 'Srowot', code: 'SWT', time: '17:31' },
        { name: 'Brambanan', code: 'BRN', time: '17:39' },
        { name: 'Maguwo', code: 'MGW', time: '17:46' },
        { name: 'Lempuyangan', code: 'LPN', time: '17:51' },
        { name: 'Yogyakarta', code: 'YK', time: '17:55' }
      ]
    },
    {
      id: 'ka-727',
      trainCode: '#727',
      trainNumber: 'KA 727',
      displayTrainName: 'COMMUTER LINE YOGYAKARTA',
      direction: 'Palur → Yogyakarta',
      originStation: 'Palur',
      destinationStation: 'Yogyakarta',
      departureTime: '18:05',
      arrivalTime: '19:28',
      isFacultative: false,
      scenario: 'MEDIUM',
      trainsetId: 'TS-KRL-01',
      tripId: 'TRIP-727',
      stops: [
        { name: 'Palur', code: 'PL', time: '18:05' },
        { name: 'Solo Jebres', code: 'SK', time: '18:11' },
        { name: 'Solo Balapan', code: 'SLO', time: '18:18' },
        { name: 'Purwosari', code: 'PWS', time: '18:23' },
        { name: 'Gawok', code: 'GW', time: '18:31' },
        { name: 'Delanggu', code: 'DL', time: '18:38' },
        { name: 'Ceper', code: 'CE', time: '18:45' },
        { name: 'Klaten', code: 'KT', time: '18:53' },
        { name: 'Srowot', code: 'SWT', time: '19:01' },
        { name: 'Brambanan', code: 'BRN', time: '19:10' },
        { name: 'Maguwo', code: 'MGW', time: '19:18' },
        { name: 'Lempuyangan', code: 'LPN', time: '19:24' },
        { name: 'Yogyakarta', code: 'YK', time: '19:28' }
      ]
    },
    {
      id: 'ka-717',
      trainCode: '#717',
      trainNumber: 'KA 717',
      displayTrainName: 'COMMUTER LINE YOGYAKARTA',
      direction: 'Palur → Yogyakarta',
      originStation: 'Palur',
      destinationStation: 'Yogyakarta',
      departureTime: '19:45',
      arrivalTime: '21:08',
      isFacultative: false,
      scenario: 'LOW',
      trainsetId: 'TS-KRL-02',
      tripId: 'TRIP-717',
      stops: [
        { name: 'Palur', code: 'PL', time: '19:45' },
        { name: 'Solo Jebres', code: 'SK', time: '19:51' },
        { name: 'Solo Balapan', code: 'SLO', time: '19:58' },
        { name: 'Purwosari', code: 'PWS', time: '20:03' },
        { name: 'Gawok', code: 'GW', time: '20:11' },
        { name: 'Delanggu', code: 'DL', time: '20:18' },
        { name: 'Ceper', code: 'CE', time: '20:25' },
        { name: 'Klaten', code: 'KT', time: '20:33' },
        { name: 'Srowot', code: 'SWT', time: '20:41' },
        { name: 'Brambanan', code: 'BRN', time: '20:50' },
        { name: 'Maguwo', code: 'MGW', time: '20:58' },
        { name: 'Lempuyangan', code: 'LPN', time: '21:04' },
        { name: 'Yogyakarta', code: 'YK', time: '21:08' }
      ]
    },
    {
      id: 'ka-709',
      trainCode: '#709',
      trainNumber: 'KA 709',
      displayTrainName: 'COMMUTER LINE YOGYAKARTA',
      direction: 'Palur → Yogyakarta',
      originStation: 'Palur',
      destinationStation: 'Yogyakarta',
      departureTime: '20:42',
      arrivalTime: '22:05',
      isFacultative: false,
      scenario: 'LOW',
      trainsetId: 'TS-KRL-03',
      tripId: 'TRIP-709',
      stops: [
        { name: 'Palur', code: 'PL', time: '20:42' },
        { name: 'Solo Jebres', code: 'SK', time: '20:48' },
        { name: 'Solo Balapan', code: 'SLO', time: '20:55' },
        { name: 'Purwosari', code: 'PWS', time: '21:00' },
        { name: 'Gawok', code: 'GW', time: '21:08' },
        { name: 'Delanggu', code: 'DL', time: '21:15' },
        { name: 'Ceper', code: 'CE', time: '21:22' },
        { name: 'Klaten', code: 'KT', time: '21:30' },
        { name: 'Srowot', code: 'SWT', time: '21:38' },
        { name: 'Brambanan', code: 'BRN', time: '21:47' },
        { name: 'Maguwo', code: 'MGW', time: '21:55' },
        { name: 'Lempuyangan', code: 'LPN', time: '22:01' },
        { name: 'Yogyakarta', code: 'YK', time: '22:05' }
      ]
    }
  ];

  // 2. Relasi Yogyakarta ➔ Palur (Arah Timur — KA Nomor Genap)
  var OFFICIAL_EASTBOUND_SCHEDULES = [
    {
      id: 'ka-720',
      trainCode: '#720',
      trainNumber: 'KA 720',
      displayTrainName: 'COMMUTER LINE YOGYAKARTA',
      direction: 'Yogyakarta → Palur',
      originStation: 'Yogyakarta',
      destinationStation: 'Palur',
      departureTime: '05:05',
      arrivalTime: '06:26',
      isFacultative: false,
      scenario: 'LOW',
      trainsetId: 'TS-KRL-01',
      tripId: 'TRIP-720',
      stops: [
        { name: 'Yogyakarta', code: 'YK', time: '05:05' },
        { name: 'Lempuyangan', code: 'LPN', time: '05:10' },
        { name: 'Maguwo', code: 'MGW', time: '05:17' },
        { name: 'Brambanan', code: 'BRN', time: '05:26' },
        { name: 'Srowot', code: 'SWT', time: '05:33' },
        { name: 'Klaten', code: 'KT', time: '05:40' },
        { name: 'Ceper', code: 'CE', time: '05:49' },
        { name: 'Delanggu', code: 'DL', time: '05:56' },
        { name: 'Gawok', code: 'GW', time: '06:03' },
        { name: 'Purwosari', code: 'PWS', time: '06:11' },
        { name: 'Solo Balapan', code: 'SLO', time: '06:16' },
        { name: 'Solo Jebres', code: 'SK', time: '06:21' },
        { name: 'Palur', code: 'PL', time: '06:26' }
      ]
    },
    {
      id: 'ka-730f',
      trainCode: '#730F',
      trainNumber: 'KA 730F',
      displayTrainName: 'COMMUTER LINE YOGYAKARTA',
      direction: 'Yogyakarta → Palur',
      originStation: 'Yogyakarta',
      destinationStation: 'Palur',
      departureTime: '06:00',
      arrivalTime: '07:20',
      isFacultative: true,
      scenario: 'MEDIUM',
      trainsetId: 'TS-KRL-02',
      tripId: 'TRIP-730F',
      stops: [
        { name: 'Yogyakarta', code: 'YK', time: '06:00' },
        { name: 'Lempuyangan', code: 'LPN', time: '06:06' },
        { name: 'Maguwo', code: 'MGW', time: '06:14' },
        { name: 'Brambanan', code: 'BRN', time: '06:23' },
        { name: 'Srowot', code: 'SWT', time: '06:30' },
        { name: 'Klaten', code: 'KT', time: '06:35' },
        { name: 'Ceper', code: 'CE', time: '06:44' },
        { name: 'Delanggu', code: 'DL', time: '06:51' },
        { name: 'Gawok', code: 'GW', time: '06:58' },
        { name: 'Purwosari', code: 'PWS', time: '07:04' },
        { name: 'Solo Balapan', code: 'SLO', time: '07:10' },
        { name: 'Solo Jebres', code: 'SK', time: '07:15' },
        { name: 'Palur', code: 'PL', time: '07:20' }
      ]
    },
    {
      id: 'ka-702',
      trainCode: '#702',
      trainNumber: 'KA 702',
      displayTrainName: 'COMMUTER LINE YOGYAKARTA',
      direction: 'Yogyakarta → Palur',
      originStation: 'Yogyakarta',
      destinationStation: 'Palur',
      departureTime: '07:05',
      arrivalTime: '08:29',
      isFacultative: false,
      scenario: 'HIGH',
      trainsetId: 'TS-KRL-03',
      tripId: 'TRIP-702',
      stops: [
        { name: 'Yogyakarta', code: 'YK', time: '07:05' },
        { name: 'Lempuyangan', code: 'LPN', time: '07:10' },
        { name: 'Maguwo', code: 'MGW', time: '07:17' },
        { name: 'Brambanan', code: 'BRN', time: '07:26' },
        { name: 'Srowot', code: 'SWT', time: '07:33' },
        { name: 'Klaten', code: 'KT', time: '07:39' },
        { name: 'Ceper', code: 'CE', time: '07:48' },
        { name: 'Delanggu', code: 'DL', time: '07:55' },
        { name: 'Gawok', code: 'GW', time: '08:02' },
        { name: 'Purwosari', code: 'PWS', time: '08:09' },
        { name: 'Solo Balapan', code: 'SLO', time: '08:15' },
        { name: 'Solo Jebres', code: 'SK', time: '08:20' },
        { name: 'Palur', code: 'PL', time: '08:29' }
      ]
    },
    {
      id: 'ka-712',
      trainCode: '#712',
      trainNumber: 'KA 712',
      displayTrainName: 'COMMUTER LINE YOGYAKARTA',
      direction: 'Yogyakarta → Palur',
      originStation: 'Yogyakarta',
      destinationStation: 'Palur',
      departureTime: '07:54',
      arrivalTime: '09:18',
      isFacultative: false,
      scenario: 'HIGH',
      trainsetId: 'TS-KRL-04',
      tripId: 'TRIP-712',
      stops: [
        { name: 'Yogyakarta', code: 'YK', time: '07:54' },
        { name: 'Lempuyangan', code: 'LPN', time: '07:59' },
        { name: 'Maguwo', code: 'MGW', time: '08:06' },
        { name: 'Brambanan', code: 'BRN', time: '08:15' },
        { name: 'Srowot', code: 'SWT', time: '08:22' },
        { name: 'Klaten', code: 'KT', time: '08:28' },
        { name: 'Ceper', code: 'CE', time: '08:37' },
        { name: 'Delanggu', code: 'DL', time: '08:44' },
        { name: 'Gawok', code: 'GW', time: '08:51' },
        { name: 'Purwosari', code: 'PWS', time: '08:59' },
        { name: 'Solo Balapan', code: 'SLO', time: '09:05' },
        { name: 'Solo Jebres', code: 'SK', time: '09:10' },
        { name: 'Palur', code: 'PL', time: '09:18' }
      ]
    },
    {
      id: 'ka-722',
      trainCode: '#722',
      trainNumber: 'KA 722',
      displayTrainName: 'COMMUTER LINE YOGYAKARTA',
      direction: 'Yogyakarta → Palur',
      originStation: 'Yogyakarta',
      destinationStation: 'Palur',
      departureTime: '08:49',
      arrivalTime: '10:12',
      isFacultative: false,
      scenario: 'MEDIUM',
      trainsetId: 'TS-KRL-01',
      tripId: 'TRIP-722',
      stops: [
        { name: 'Yogyakarta', code: 'YK', time: '08:49' },
        { name: 'Lempuyangan', code: 'LPN', time: '08:54' },
        { name: 'Maguwo', code: 'MGW', time: '09:01' },
        { name: 'Brambanan', code: 'BRN', time: '09:10' },
        { name: 'Srowot', code: 'SWT', time: '09:17' },
        { name: 'Klaten', code: 'KT', time: '09:23' },
        { name: 'Ceper', code: 'CE', time: '09:32' },
        { name: 'Delanggu', code: 'DL', time: '09:39' },
        { name: 'Gawok', code: 'GW', time: '09:45' },
        { name: 'Purwosari', code: 'PWS', time: '09:52' },
        { name: 'Solo Balapan', code: 'SLO', time: '09:59' },
        { name: 'Solo Jebres', code: 'SK', time: '10:04' },
        { name: 'Palur', code: 'PL', time: '10:12' }
      ]
    },
    {
      id: 'ka-732a',
      trainCode: '#732A',
      trainNumber: 'KA 732A',
      displayTrainName: 'COMMUTER LINE YOGYAKARTA',
      direction: 'Yogyakarta → Palur',
      originStation: 'Yogyakarta',
      destinationStation: 'Palur',
      departureTime: '09:38',
      arrivalTime: '10:58',
      isFacultative: false,
      scenario: 'LOW',
      trainsetId: 'TS-KRL-02',
      tripId: 'TRIP-732A',
      stops: [
        { name: 'Yogyakarta', code: 'YK', time: '09:38' },
        { name: 'Lempuyangan', code: 'LPN', time: '09:43' },
        { name: 'Maguwo', code: 'MGW', time: '09:50' },
        { name: 'Brambanan', code: 'BRN', time: '09:59' },
        { name: 'Srowot', code: 'SWT', time: '10:06' },
        { name: 'Klaten', code: 'KT', time: '10:12' },
        { name: 'Ceper', code: 'CE', time: '10:21' },
        { name: 'Delanggu', code: 'DL', time: '10:28' },
        { name: 'Gawok', code: 'GW', time: '10:34' },
        { name: 'Purwosari', code: 'PWS', time: '10:41' },
        { name: 'Solo Balapan', code: 'SLO', time: '10:47' },
        { name: 'Solo Jebres', code: 'SK', time: '10:52' },
        { name: 'Palur', code: 'PL', time: '10:58' }
      ]
    },
    {
      id: 'ka-704',
      trainCode: '#704',
      trainNumber: 'KA 704',
      displayTrainName: 'COMMUTER LINE YOGYAKARTA',
      direction: 'Yogyakarta → Palur',
      originStation: 'Yogyakarta',
      destinationStation: 'Palur',
      departureTime: '10:56',
      arrivalTime: '12:18',
      isFacultative: false,
      scenario: 'LOW',
      trainsetId: 'TS-KRL-03',
      tripId: 'TRIP-704',
      stops: [
        { name: 'Yogyakarta', code: 'YK', time: '10:56' },
        { name: 'Lempuyangan', code: 'LPN', time: '11:01' },
        { name: 'Maguwo', code: 'MGW', time: '11:08' },
        { name: 'Brambanan', code: 'BRN', time: '11:17' },
        { name: 'Srowot', code: 'SWT', time: '11:24' },
        { name: 'Klaten', code: 'KT', time: '11:30' },
        { name: 'Ceper', code: 'CE', time: '11:39' },
        { name: 'Delanggu', code: 'DL', time: '11:46' },
        { name: 'Gawok', code: 'GW', time: '11:52' },
        { name: 'Purwosari', code: 'PWS', time: '12:00' },
        { name: 'Solo Balapan', code: 'SLO', time: '12:07' },
        { name: 'Solo Jebres', code: 'SK', time: '12:12' },
        { name: 'Palur', code: 'PL', time: '12:18' }
      ]
    },
    {
      id: 'ka-724',
      trainCode: '#724',
      trainNumber: 'KA 724',
      displayTrainName: 'COMMUTER LINE YOGYAKARTA',
      direction: 'Yogyakarta → Palur',
      originStation: 'Yogyakarta',
      destinationStation: 'Palur',
      departureTime: '12:07',
      arrivalTime: '13:30',
      isFacultative: false,
      scenario: 'MEDIUM',
      trainsetId: 'TS-KRL-04',
      tripId: 'TRIP-724',
      stops: [
        { name: 'Yogyakarta', code: 'YK', time: '12:07' },
        { name: 'Lempuyangan', code: 'LPN', time: '12:12' },
        { name: 'Maguwo', code: 'MGW', time: '12:19' },
        { name: 'Brambanan', code: 'BRN', time: '12:28' },
        { name: 'Srowot', code: 'SWT', time: '12:35' },
        { name: 'Klaten', code: 'KT', time: '12:41' },
        { name: 'Ceper', code: 'CE', time: '12:50' },
        { name: 'Delanggu', code: 'DL', time: '12:57' },
        { name: 'Gawok', code: 'GW', time: '13:03' },
        { name: 'Purwosari', code: 'PWS', time: '13:10' },
        { name: 'Solo Balapan', code: 'SLO', time: '13:17' },
        { name: 'Solo Jebres', code: 'SK', time: '13:22' },
        { name: 'Palur', code: 'PL', time: '13:30' }
      ]
    },
    {
      id: 'ka-714',
      trainCode: '#714',
      trainNumber: 'KA 714',
      displayTrainName: 'COMMUTER LINE YOGYAKARTA',
      direction: 'Yogyakarta → Palur',
      originStation: 'Yogyakarta',
      destinationStation: 'Palur',
      departureTime: '13:57',
      arrivalTime: '15:21',
      isFacultative: false,
      scenario: 'MEDIUM',
      trainsetId: 'TS-KRL-01',
      tripId: 'TRIP-714',
      stops: [
        { name: 'Yogyakarta', code: 'YK', time: '13:57' },
        { name: 'Lempuyangan', code: 'LPN', time: '14:02' },
        { name: 'Maguwo', code: 'MGW', time: '14:09' },
        { name: 'Brambanan', code: 'BRN', time: '14:18' },
        { name: 'Srowot', code: 'SWT', time: '14:26' },
        { name: 'Klaten', code: 'KT', time: '14:33' },
        { name: 'Ceper', code: 'CE', time: '14:42' },
        { name: 'Delanggu', code: 'DL', time: '14:49' },
        { name: 'Gawok', code: 'GW', time: '14:56' },
        { name: 'Purwosari', code: 'PWS', time: '15:03' },
        { name: 'Solo Balapan', code: 'SLO', time: '15:09' },
        { name: 'Solo Jebres', code: 'SK', time: '15:14' },
        { name: 'Palur', code: 'PL', time: '15:21' }
      ]
    },
    {
      id: 'ka-706',
      trainCode: '#706',
      trainNumber: 'KA 706',
      displayTrainName: 'COMMUTER LINE YOGYAKARTA',
      direction: 'Yogyakarta → Palur',
      originStation: 'Yogyakarta',
      destinationStation: 'Palur',
      departureTime: '15:01',
      arrivalTime: '16:25',
      isFacultative: false,
      scenario: 'HIGH',
      trainsetId: 'TS-KRL-02',
      tripId: 'TRIP-706',
      stops: [
        { name: 'Yogyakarta', code: 'YK', time: '15:01' },
        { name: 'Lempuyangan', code: 'LPN', time: '15:06' },
        { name: 'Maguwo', code: 'MGW', time: '15:13' },
        { name: 'Brambanan', code: 'BRN', time: '15:22' },
        { name: 'Srowot', code: 'SWT', time: '15:29' },
        { name: 'Klaten', code: 'KT', time: '15:36' },
        { name: 'Ceper', code: 'CE', time: '15:45' },
        { name: 'Delanggu', code: 'DL', time: '15:52' },
        { name: 'Gawok', code: 'GW', time: '15:59' },
        { name: 'Purwosari', code: 'PWS', time: '16:06' },
        { name: 'Solo Balapan', code: 'SLO', time: '16:13' },
        { name: 'Solo Jebres', code: 'SK', time: '16:18' },
        { name: 'Palur', code: 'PL', time: '16:25' }
      ]
    },
    {
      id: 'ka-726',
      trainCode: '#726',
      trainNumber: 'KA 726',
      displayTrainName: 'COMMUTER LINE YOGYAKARTA',
      direction: 'Yogyakarta → Palur',
      originStation: 'Yogyakarta',
      destinationStation: 'Palur',
      departureTime: '16:10',
      arrivalTime: '17:45',
      isFacultative: false,
      scenario: 'HIGH',
      trainsetId: 'TS-KRL-03',
      tripId: 'TRIP-726',
      stops: [
        { name: 'Yogyakarta', code: 'YK', time: '16:10' },
        { name: 'Lempuyangan', code: 'LPN', time: '16:15' },
        { name: 'Maguwo', code: 'MGW', time: '16:22' },
        { name: 'Brambanan', code: 'BRN', time: '16:31' },
        { name: 'Srowot', code: 'SWT', time: '16:38' },
        { name: 'Klaten', code: 'KT', time: '16:44' },
        { name: 'Ceper', code: 'CE', time: '17:00' },
        { name: 'Delanggu', code: 'DL', time: '17:09' },
        { name: 'Gawok', code: 'GW', time: '17:18' },
        { name: 'Purwosari', code: 'PWS', time: '17:26' },
        { name: 'Solo Balapan', code: 'SLO', time: '17:33' },
        { name: 'Solo Jebres', code: 'SK', time: '17:38' },
        { name: 'Palur', code: 'PL', time: '17:45' }
      ]
    },
    {
      id: 'ka-716',
      trainCode: '#716',
      trainNumber: 'KA 716',
      displayTrainName: 'COMMUTER LINE YOGYAKARTA',
      direction: 'Yogyakarta → Palur',
      originStation: 'Yogyakarta',
      destinationStation: 'Palur',
      departureTime: '17:35',
      arrivalTime: '18:57',
      isFacultative: false,
      scenario: 'HIGH',
      trainsetId: 'TS-KRL-04',
      tripId: 'TRIP-716',
      stops: [
        { name: 'Yogyakarta', code: 'YK', time: '17:35' },
        { name: 'Lempuyangan', code: 'LPN', time: '17:40' },
        { name: 'Maguwo', code: 'MGW', time: '17:47' },
        { name: 'Brambanan', code: 'BRN', time: '17:56' },
        { name: 'Srowot', code: 'SWT', time: '18:02' },
        { name: 'Klaten', code: 'KT', time: '18:08' },
        { name: 'Ceper', code: 'CE', time: '18:18' },
        { name: 'Delanggu', code: 'DL', time: '18:25' },
        { name: 'Gawok', code: 'GW', time: '18:31' },
        { name: 'Purwosari', code: 'PWS', time: '18:38' },
        { name: 'Solo Balapan', code: 'SLO', time: '18:45' },
        { name: 'Solo Jebres', code: 'SK', time: '18:50' },
        { name: 'Palur', code: 'PL', time: '18:57' }
      ]
    },
    {
      id: 'ka-708',
      trainCode: '#708',
      trainNumber: 'KA 708',
      displayTrainName: 'COMMUTER LINE YOGYAKARTA',
      direction: 'Yogyakarta → Palur',
      originStation: 'Yogyakarta',
      destinationStation: 'Palur',
      departureTime: '18:08',
      arrivalTime: '19:28',
      isFacultative: false,
      scenario: 'MEDIUM',
      trainsetId: 'TS-KRL-01',
      tripId: 'TRIP-708',
      stops: [
        { name: 'Yogyakarta', code: 'YK', time: '18:08' },
        { name: 'Lempuyangan', code: 'LPN', time: '18:13' },
        { name: 'Maguwo', code: 'MGW', time: '18:20' },
        { name: 'Brambanan', code: 'BRN', time: '18:29' },
        { name: 'Srowot', code: 'SWT', time: '18:36' },
        { name: 'Klaten', code: 'KT', time: '18:42' },
        { name: 'Ceper', code: 'CE', time: '18:51' },
        { name: 'Delanggu', code: 'DL', time: '18:58' },
        { name: 'Gawok', code: 'GW', time: '19:04' },
        { name: 'Purwosari', code: 'PWS', time: '19:11' },
        { name: 'Solo Balapan', code: 'SLO', time: '19:17' },
        { name: 'Solo Jebres', code: 'SK', time: '19:22' },
        { name: 'Palur', code: 'PL', time: '19:28' }
      ]
    },
    {
      id: 'ka-728',
      trainCode: '#728',
      trainNumber: 'KA 728',
      displayTrainName: 'COMMUTER LINE YOGYAKARTA',
      direction: 'Yogyakarta → Palur',
      originStation: 'Yogyakarta',
      destinationStation: 'Palur',
      departureTime: '20:15',
      arrivalTime: '21:40',
      isFacultative: false,
      scenario: 'LOW',
      trainsetId: 'TS-KRL-02',
      tripId: 'TRIP-728',
      stops: [
        { name: 'Yogyakarta', code: 'YK', time: '20:15' },
        { name: 'Lempuyangan', code: 'LPN', time: '20:20' },
        { name: 'Maguwo', code: 'MGW', time: '20:27' },
        { name: 'Brambanan', code: 'BRN', time: '20:36' },
        { name: 'Srowot', code: 'SWT', time: '20:44' },
        { name: 'Klaten', code: 'KT', time: '20:50' },
        { name: 'Ceper', code: 'CE', time: '20:59' },
        { name: 'Delanggu', code: 'DL', time: '21:06' },
        { name: 'Gawok', code: 'GW', time: '21:12' },
        { name: 'Purwosari', code: 'PWS', time: '21:19' },
        { name: 'Solo Balapan', code: 'SLO', time: '21:25' },
        { name: 'Solo Jebres', code: 'SK', time: '21:30' },
        { name: 'Palur', code: 'PL', time: '21:40' }
      ]
    },
    {
      id: 'ka-718',
      trainCode: '#718',
      trainNumber: 'KA 718',
      displayTrainName: 'COMMUTER LINE YOGYAKARTA',
      direction: 'Yogyakarta → Palur',
      originStation: 'Yogyakarta',
      destinationStation: 'Palur',
      departureTime: '21:20',
      arrivalTime: '22:43',
      isFacultative: false,
      scenario: 'LOW',
      trainsetId: 'TS-KRL-03',
      tripId: 'TRIP-718',
      stops: [
        { name: 'Yogyakarta', code: 'YK', time: '21:20' },
        { name: 'Lempuyangan', code: 'LPN', time: '21:25' },
        { name: 'Maguwo', code: 'MGW', time: '21:32' },
        { name: 'Brambanan', code: 'BRN', time: '21:41' },
        { name: 'Srowot', code: 'SWT', time: '21:48' },
        { name: 'Klaten', code: 'KT', time: '21:54' },
        { name: 'Ceper', code: 'CE', time: '22:04' },
        { name: 'Delanggu', code: 'DL', time: '22:12' },
        { name: 'Gawok', code: 'GW', time: '22:19' },
        { name: 'Purwosari', code: 'PWS', time: '22:26' },
        { name: 'Solo Balapan', code: 'SLO', time: '22:31' },
        { name: 'Solo Jebres', code: 'SK', time: '22:36' },
        { name: 'Palur', code: 'PL', time: '22:43' }
      ]
    },
    {
      id: 'ka-710',
      trainCode: '#710',
      trainNumber: 'KA 710',
      displayTrainName: 'COMMUTER LINE YOGYAKARTA',
      direction: 'Yogyakarta → Palur',
      originStation: 'Yogyakarta',
      destinationStation: 'Palur',
      departureTime: '22:35',
      arrivalTime: '00:00',
      isFacultative: false,
      scenario: 'LOW',
      trainsetId: 'TS-KRL-04',
      tripId: 'TRIP-710',
      stops: [
        { name: 'Yogyakarta', code: 'YK', time: '22:35' },
        { name: 'Lempuyangan', code: 'LPN', time: '22:40' },
        { name: 'Maguwo', code: 'MGW', time: '22:47' },
        { name: 'Brambanan', code: 'BRN', time: '22:56' },
        { name: 'Srowot', code: 'SWT', time: '23:03' },
        { name: 'Klaten', code: 'KT', time: '23:10' },
        { name: 'Ceper', code: 'CE', time: '23:20' },
        { name: 'Delanggu', code: 'DL', time: '23:28' },
        { name: 'Gawok', code: 'GW', time: '23:34' },
        { name: 'Purwosari', code: 'PWS', time: '23:41' },
        { name: 'Solo Balapan', code: 'SLO', time: '23:48' },
        { name: 'Solo Jebres', code: 'SK', time: '23:53' },
        { name: 'Palur', code: 'PL', time: '00:00' }
      ]
    }
  ];

  // Gabungkan seluruh jadwal resmi
  var DEFAULT_SCHEDULES = OFFICIAL_WESTBOUND_SCHEDULES.concat(OFFICIAL_EASTBOUND_SCHEDULES).map(function (item) {
    if (!item.carriages) {
      item.carriages = createDefaultCarriages(item.scenario);
    }
    return item;
  });

  /* ==========================================================================
     METODE LOCAL STORAGE & LIFECYCLE
     ========================================================================== */

  function initStorage() {
    try {
      if (typeof localStorage === 'undefined') return;

      var existingVersion = localStorage.getItem(DATA_VERSION_KEY);
      var raw = localStorage.getItem(STORAGE_KEY);

      // Jika versi data jadwal belum resmi 2026 atau data lama dummy, reset ke jadwal resmi
      if (existingVersion !== 'v2026.06.02' || !raw) {
        localStorage.setItem(STORAGE_KEY, JSON.stringify(DEFAULT_SCHEDULES));
        localStorage.setItem(DATA_VERSION_KEY, 'v2026.06.02');
        if (!localStorage.getItem(ACTIVE_ID_KEY)) {
          localStorage.setItem(ACTIVE_ID_KEY, 'ka-701');
        }
      }
    } catch (e) {
      // Fallback in-memory
    }
  }

  function getAll() {
    try {
      if (typeof localStorage !== 'undefined') {
        var raw = localStorage.getItem(STORAGE_KEY);
        if (raw) {
          var parsed = JSON.parse(raw);
          if (Array.isArray(parsed) && parsed.length > 0) {
            return parsed;
          }
        }
      }
    } catch (e) {}
    return DEFAULT_SCHEDULES.slice();
  }

  function saveAll(schedules) {
    try {
      if (typeof localStorage !== 'undefined') {
        localStorage.setItem(STORAGE_KEY, JSON.stringify(schedules));
        return true;
      }
    } catch (e) {}
    return false;
  }

  function resetDefaults() {
    var copy = JSON.parse(JSON.stringify(DEFAULT_SCHEDULES));
    saveAll(copy);
    try {
      if (typeof localStorage !== 'undefined') {
        localStorage.setItem(DATA_VERSION_KEY, 'v2026.06.02');
        localStorage.setItem(ACTIVE_ID_KEY, 'ka-701');
      }
    } catch (e) {}
    return copy;
  }

  function getById(id) {
    var all = getAll();
    for (var i = 0; i < all.length; i++) {
      if (all[i].id === id) return all[i];
    }
    return null;
  }

  function setActiveTrip(id) {
    var target = getById(id);
    if (!target) return false;
    try {
      if (typeof localStorage !== 'undefined') {
        localStorage.setItem(ACTIVE_ID_KEY, id);
      }
    } catch (e) {}
    return true;
  }

  function getActiveTrip() {
    try {
      if (typeof localStorage !== 'undefined') {
        var activeId = localStorage.getItem(ACTIVE_ID_KEY);
        if (activeId) {
          var found = getById(activeId);
          if (found) return found;
        }
      }
    } catch (e) {}
    var all = getAll();
    return all.length > 0 ? all[0] : DEFAULT_SCHEDULES[0];
  }

  /* ==========================================================================
     METODE RESOLUSI STASIUN & PENCARIAN CERDAS
     ========================================================================== */

  function normalizeStationName(nameOrCode) {
    if (!nameOrCode || typeof nameOrCode !== 'string') return '';
    var q = nameOrCode.trim().toLowerCase();

    for (var i = 0; i < STATION_DETAILS.length; i++) {
      var s = STATION_DETAILS[i];
      if (s.name.toLowerCase() === q ||
          s.code.toLowerCase() === q ||
          (s.altCode && s.altCode.toLowerCase() === q) ||
          s.alias.toLowerCase() === q ||
          (s.name.toLowerCase() + ' (' + s.code.toLowerCase() + ')') === q) {
        return s.name;
      }
    }

    for (var j = 0; j < STATIONS.length; j++) {
      if (STATIONS[j].toLowerCase() === q) return STATIONS[j];
    }

    return nameOrCode.trim();
  }

  function getStationDetail(nameOrCode) {
    var norm = normalizeStationName(nameOrCode);
    for (var i = 0; i < STATION_DETAILS.length; i++) {
      if (STATION_DETAILS[i].name === norm || 
          STATION_DETAILS[i].code.toUpperCase() === (nameOrCode || '').trim().toUpperCase() ||
          (STATION_DETAILS[i].altCode && STATION_DETAILS[i].altCode.toUpperCase() === (nameOrCode || '').trim().toUpperCase())) {
        return STATION_DETAILS[i];
      }
    }
    return null;
  }

  function searchStations(query) {
    if (!query || typeof query !== 'string') {
      return STATION_DETAILS.slice();
    }
    var q = query.trim().toLowerCase();
    return STATION_DETAILS.filter(function (s) {
      return s.name.toLowerCase().indexOf(q) !== -1 ||
             s.code.toLowerCase().indexOf(q) !== -1 ||
             (s.altCode && s.altCode.toLowerCase().indexOf(q) !== -1) ||
             s.city.toLowerCase().indexOf(q) !== -1 ||
             s.alias.toLowerCase().indexOf(q) !== -1;
    });
  }

  function getAvailableDestinations(originStation) {
    var normOrigin = normalizeStationName(originStation);
    return STATION_DETAILS.filter(function (s) {
      return s.name !== normOrigin;
    });
  }

  /* ==========================================================================
     KALKULASI DURASI & WAKTU
     ========================================================================== */

  function timeToMinutes(timeStr) {
    if (!timeStr || typeof timeStr !== 'string') return 0;
    var parts = timeStr.split(':');
    var h = parseInt(parts[0], 10) || 0;
    var m = parseInt(parts[1], 10) || 0;
    return (h * 60) + m;
  }

  function calculateDurationMinutes(depTime, arrTime) {
    var depMin = timeToMinutes(depTime);
    var arrMin = timeToMinutes(arrTime);
    if (arrMin < depMin) {
      // Melewati tengah malam (misal 23:40 -> 00:00)
      arrMin += 24 * 60;
    }
    return Math.max(0, arrMin - depMin);
  }

  function formatDurationDisplay(minutes) {
    var h = Math.floor(minutes / 60);
    var m = minutes % 60;
    if (h > 0) {
      return h + ' jam ' + (m > 0 ? m + ' menit' : '');
    }
    return m + ' menit';
  }

  /* ==========================================================================
     LOGIKA PENCARIAN JADWAL (BAGIAN 4 - SESUAI JADWAL RESMI)
     ========================================================================== */

  /**
   * Mencari seluruh jadwal KRL berdasarkan stasiun asal dan stasiun tujuan pilihan pengguna.
   * Logika resmi:
   * 1. Menemukan seluruh kereta yang melewati stasiun asal.
   * 2. Memastikan kereta tersebut juga melewati stasiun tujuan.
   * 3. Memastikan urutan pemberhentian sesuai arah perjalanan (originStopIndex < destStopIndex).
   * 4. Mengambil jam keberangkatan tepat pada kolom stasiun asal yang dipilih pengguna.
   * 5. Mengambil jam kedatangan tepat pada kolom stasiun tujuan yang dipilih pengguna.
   * 6. Mengurutkan berdasarkan jam keberangkatan stasiun asal paling awal.
   */
  function search(origin, destination, travelDate, timeFilter) {
    var normOrigin = normalizeStationName(origin);
    var normDest = normalizeStationName(destination);

    // 1. Validasi Keberadaan Input
    if (!normOrigin || !normDest) {
      return {
        isValid: false,
        error: 'Silakan pilih stasiun keberangkatan dan stasiun tujuan.',
        results: []
      };
    }

    // 2. Validasi Stasiun Asal & Tujuan Tidak Boleh Sama
    if (normOrigin.toLowerCase() === normDest.toLowerCase()) {
      return {
        isValid: false,
        error: 'Stasiun keberangkatan dan stasiun tujuan tidak boleh sama.',
        results: []
      };
    }

    var allSchedules = getAll();
    var matchingResults = [];

    // Deteksi arah stasiun
    var originIdxRef = STATIONS.indexOf(normOrigin);
    var destIdxRef = STATIONS.indexOf(normDest);
    var expectedDirection = (originIdxRef !== -1 && destIdxRef !== -1 && originIdxRef < destIdxRef) ?
      'Yogyakarta → Palur' : 'Palur → Yogyakarta';

    for (var i = 0; i < allSchedules.length; i++) {
      var item = allSchedules[i];
      var stops = item.stops;

      // Jika kereta tidak memiliki stops detail, lewati
      if (!Array.isArray(stops) || stops.length === 0) continue;

      var originStopIdx = -1;
      var destStopIdx = -1;
      var originStop = null;
      var destStop = null;

      for (var s = 0; s < stops.length; s++) {
        var stopNorm = normalizeStationName(stops[s].name);
        if (stopNorm === normOrigin) {
          originStopIdx = s;
          originStop = stops[s];
        }
        if (stopNorm === normDest) {
          destStopIdx = s;
          destStop = stops[s];
        }
      }

      // Pastikan kedua stasiun dilewati kereta dan urutannya benar (asal sebelum tujuan)
      if (originStopIdx !== -1 && destStopIdx !== -1 && originStopIdx < destStopIdx) {
        var depTimeAtOrigin = originStop.time;
        var arrTimeAtDest = destStop.time;
        var durationMin = calculateDurationMinutes(depTimeAtOrigin, arrTimeAtDest);

        // Filter Rentang Waktu (Next Hour, Today, Custom)
        var passTimeFilter = true;
        if (timeFilter && timeFilter.type) {
          var depMin = timeToMinutes(depTimeAtOrigin);

          if (timeFilter.type === 'NEXT_HOUR') {
            var now = new Date();
            var curMin = (now.getHours() * 60) + now.getMinutes();
            var nextHourMin = curMin + 60;
            // Jika jam melewati tengah malam
            if (nextHourMin <= 24 * 60) {
              passTimeFilter = (depMin >= curMin && depMin <= nextHourMin);
            } else {
              passTimeFilter = (depMin >= curMin || depMin <= (nextHourMin % (24 * 60)));
            }
          } else if (timeFilter.type === 'CUSTOM') {
            var fromMin = timeToMinutes(timeFilter.fromTime || '00:00');
            var untilMin = timeToMinutes(timeFilter.untilTime || '23:59');
            if (untilMin >= fromMin) {
              passTimeFilter = (depMin >= fromMin && depMin <= untilMin);
            } else {
              passTimeFilter = (depMin >= fromMin || depMin <= untilMin);
            }
          }
        }

        if (passTimeFilter) {
          matchingResults.push({
            id: item.id,
            trainCode: item.trainCode || item.trainNumber,
            trainNumber: item.trainNumber,
            displayTrainName: item.displayTrainName || 'COMMUTER LINE YOGYAKARTA',
            tripId: item.tripId,
            trainsetId: item.trainsetId,
            isFacultative: !!item.isFacultative,
            scenario: item.scenario || 'LOW',
            carriages: item.carriages,
            // Jam spesifik stasiun pilihan pengguna:
            searchOrigin: normOrigin,
            searchDestination: normDest,
            departureTime: depTimeAtOrigin,
            arrivalTime: arrTimeAtDest,
            durationMinutes: durationMin,
            durationDisplay: formatDurationDisplay(durationMin),
            // Data rute awal-akhir kereta:
            trainOrigin: item.originStation,
            trainDestination: item.destinationStation,
            trainTerminusDepartureTime: item.departureTime,
            trainTerminusArrivalTime: item.arrivalTime,
            stops: stops
          });
        }
      }
    }

    // Urutkan jadwal berdasarkan jam keberangkatan stasiun asal pengguna (paling awal duluan)
    matchingResults.sort(function (a, b) {
      return timeToMinutes(a.departureTime) - timeToMinutes(b.departureTime);
    });

    return {
      isValid: true,
      origin: normOrigin,
      destination: normDest,
      direction: expectedDirection,
      travelDate: travelDate || new Date().toISOString().split('T')[0],
      sourceInfo: Constants.SCHEDULE_SOURCE_INFO,
      results: matchingResults
    };
  }

  /* ==========================================================================
     TIMELINE RUTE KERETA (BAGIAN 5 - VISUALISASI VERTIKAL DETAIL)
     ========================================================================== */

  function getTrainRouteDetails(scheduleOrId, userOrigin, userDestination) {
    var schedule = typeof scheduleOrId === 'string' ? getById(scheduleOrId) : scheduleOrId;
    if (!schedule) return null;

    var normOrigin = userOrigin ? normalizeStationName(userOrigin) : schedule.originStation;
    var normDest = userDestination ? normalizeStationName(userDestination) : schedule.destinationStation;

    var stops = schedule.stops || [];
    var userOriginIdx = -1;
    var userDestIdx = -1;

    for (var i = 0; i < stops.length; i++) {
      var sNorm = normalizeStationName(stops[i].name);
      if (sNorm === normOrigin) userOriginIdx = i;
      if (sNorm === normDest) userDestIdx = i;
    }

    var enrichedStops = stops.map(function (stop, idx) {
      var sNorm = normalizeStationName(stop.name);
      var detail = getStationDetail(sNorm);
      var isOrigin = (idx === userOriginIdx);
      var isDest = (idx === userDestIdx);
      var inTrip = (userOriginIdx !== -1 && userDestIdx !== -1 && idx >= userOriginIdx && idx <= userDestIdx);

      var role = 'OUTSIDE_TRIP';
      if (isOrigin) role = 'USER_ORIGIN';
      else if (isDest) role = 'USER_DESTINATION';
      else if (inTrip) role = 'USER_INTERMEDIATE';

      return {
        order: idx,
        name: stop.name,
        code: stop.code || (detail ? detail.code : ''),
        time: stop.time,
        city: detail ? detail.city : '',
        isTransit: detail ? !!detail.isTransit : false,
        isAirport: detail ? !!detail.isAirport : false,
        transitDesc: detail ? detail.transitDesc : '',
        role: role,
        isUserOrigin: isOrigin,
        isUserDestination: isDest,
        isInUserTrip: inTrip
      };
    });

    var userDepTime = userOriginIdx !== -1 ? stops[userOriginIdx].time : schedule.departureTime;
    var userArrTime = userDestIdx !== -1 ? stops[userDestIdx].time : schedule.arrivalTime;
    var durMin = calculateDurationMinutes(userDepTime, userArrTime);

    return {
      schedule: schedule,
      userOrigin: normOrigin,
      userDestination: normDest,
      userDepartureTime: userDepTime,
      userArrivalTime: userArrTime,
      durationMinutes: durMin,
      durationDisplay: formatDurationDisplay(durMin),
      startStation: schedule.originStation,
      endStation: schedule.destinationStation,
      stops: enrichedStops
    };
  }

  /* ==========================================================================
     CRUD ADMIN (DIPERTAHANKAN UNTUK DASHBOARD PETUGAS)
     ========================================================================== */

  function add(tripData) {
    if (!tripData || !tripData.trainNumber) {
      return { success: false, message: 'Nomor kereta harus diisi.' };
    }

    var all = getAll();
    var newId = 'ka-custom-' + Date.now();
    var normOrigin = normalizeStationName(tripData.originStation || STATIONS[0]);
    var normDest = normalizeStationName(tripData.destinationStation || STATIONS[STATIONS.length - 1]);

    var newTrip = {
      id: newId,
      trainCode: tripData.trainCode || ('#' + tripData.trainNumber.replace(/[^0-9]/g, '')),
      trainNumber: tripData.trainNumber,
      displayTrainName: tripData.displayTrainName || 'COMMUTER LINE YOGYAKARTA',
      direction: normOrigin + ' → ' + normDest,
      originStation: normOrigin,
      destinationStation: normDest,
      departureTime: tripData.departureTime || '08:00',
      arrivalTime: tripData.arrivalTime || '09:20',
      scenario: tripData.scenario || 'LOW',
      trainsetId: tripData.trainsetId || 'TS-CUSTOM-01',
      tripId: tripData.tripId || ('TRIP-' + newId),
      isFacultative: !!tripData.isFacultative,
      notes: tripData.notes || '',
      stops: tripData.stops || DEFAULT_SCHEDULES[0].stops,
      carriages: createDefaultCarriages(tripData.scenario || 'LOW')
    };

    all.push(newTrip);
    saveAll(all);

    return { success: true, schedule: newTrip };
  }

  function update(id, patchData) {
    var all = getAll();
    var targetIdx = -1;

    for (var i = 0; i < all.length; i++) {
      if (all[i].id === id) {
        targetIdx = i;
        break;
      }
    }

    if (targetIdx === -1) {
      return { success: false, message: 'Jadwal tidak ditemukan.' };
    }

    var target = all[targetIdx];
    for (var k in patchData) {
      if (Object.prototype.hasOwnProperty.call(patchData, k)) {
        target[k] = patchData[k];
      }
    }

    all[targetIdx] = target;
    saveAll(all);

    return { success: true, schedule: target };
  }

  function deleteSchedule(id) {
    var all = getAll();
    var filtered = all.filter(function (item) { return item.id !== id; });
    if (filtered.length === all.length) {
      return { success: false, message: 'Jadwal tidak ditemukan.' };
    }

    saveAll(filtered);
    return { success: true };
  }

  // Inisialisasi awal saat modul dimuat
  initStorage();

  return {
    STATIONS: STATIONS,
    STATION_DETAILS: STATION_DETAILS,
    OFFICIAL_WESTBOUND_SCHEDULES: OFFICIAL_WESTBOUND_SCHEDULES,
    OFFICIAL_EASTBOUND_SCHEDULES: OFFICIAL_EASTBOUND_SCHEDULES,
    getAll: getAll,
    getById: getById,
    getActiveTrip: getActiveTrip,
    setActiveTrip: setActiveTrip,
    resetDefaults: resetDefaults,
    searchStations: searchStations,
    getStationDetail: getStationDetail,
    getAvailableDestinations: getAvailableDestinations,
    normalizeStationName: normalizeStationName,
    calculateDurationMinutes: calculateDurationMinutes,
    formatDurationDisplay: formatDurationDisplay,
    search: search,
    getTrainRouteDetails: getTrainRouteDetails,
    add: add,
    update: update,
    delete: deleteSchedule
  };
});
