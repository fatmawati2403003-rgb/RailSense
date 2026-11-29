/**
 * RailSense - Application Bootstrap (Revisi Sesuai Masukan Dosen 23-11)
 * Dokumen Acuan: PRD MVP Versi 4.1 & Lembar Catatan Revisi Dosen MTJ 3A
 */
(function (root) {
  'use strict';

  var KRL = root.KRL || {};
  var engineInstance = null;

  /**
   * 1. Render Diagram Rangkaian Kereta (Train Formation Overview)
   * Menampilkan tata letak fisik gerbong K1 sampai K6 secara visual horizontal.
   * 
   * @param {Array<Object>} physicalCarriages 
   * @param {boolean} isAvailable 
   */
  function renderTrainFormation(physicalCarriages, isAvailable) {
    var container = document.getElementById('train-formation-container');
    if (!container) return;

    if (!isAvailable || !physicalCarriages || physicalCarriages.length === 0) {
      container.innerHTML = `
        <div class="train-formation-box">
          <div class="train-formation-header">
            <span class="train-formation-label">🚆 Visualisasi Rangkaian Kereta (Yogyakarta &rarr; Palur):</span>
            <span class="train-legend" style="color: #ef4444; font-weight: 700;">Status: Data Tidak Tersedia</span>
          </div>
          <div class="train-track-scroll">
            <div class="train-track">
              <div class="train-engine">
                <div class="engine-icon">🚂</div>
                <div class="engine-label">Lokomotif<br><small>(Depan)</small></div>
              </div>
              ${KRL.Constants.CARRIAGE_IDS.map(function (cid) {
                return `
                  <div class="train-car density-unavailable">
                    <div class="car-header"><span class="car-id">${cid}</span></div>
                    <div class="car-percent">--%</div>
                    <div class="car-category">Tidak Tersedia</div>
                    <div class="car-passengers">--/250</div>
                  </div>
                `;
              }).join('')}
            </div>
          </div>
        </div>
      `;
      return;
    }

    var carsHtml = physicalCarriages.map(function (c) {
      var badgeText = c.is_most_recommended ? '★ Terlengang' : 
                      (c.recommendation_rank === 6 ? '⚠️ Terpadat' : 'Rank #' + c.recommendation_rank);

      return `
        <div class="train-car ${c.css_class} ${c.is_most_recommended ? 'car-highlight-best' : ''} ${c.recommendation_rank === 6 ? 'car-highlight-worst' : ''}">
          <div class="car-header">
            <span class="car-id">Gerbong ${c.carriage_id}</span>
            <span class="car-badge">${badgeText}</span>
          </div>
          <div class="car-percent">${c.formatted_percent}</div>
          <div class="car-category color-${c.css_class}">${c.category_label}</div>
          <div class="car-passengers">${c.passenger_count} / ${c.assumed_capacity} orang</div>
        </div>
      `;
    }).join('');

    container.innerHTML = `
      <div class="train-formation-box">
        <div class="train-formation-header">
          <span class="train-formation-label">🚆 Visualisasi Kepadatan Rangkaian Kereta (Arah Yogyakarta &rarr; Palur):</span>
          <span class="train-legend">
            <span class="legend-dot dot-low"></span> 0–50% Rendah &nbsp;|&nbsp;
            <span class="legend-dot dot-medium"></span> 51–80% Sedang &nbsp;|&nbsp;
            <span class="legend-dot dot-high"></span> 81–100%+ Tinggi
          </span>
        </div>
        <div class="train-track-scroll">
          <div class="train-track">
            <div class="train-engine">
              <div class="engine-icon">🚂</div>
              <div class="engine-label">Lokomotif<br><small>(Depan)</small></div>
            </div>
            ${carsHtml}
          </div>
        </div>
      </div>
    `;
  }

  /**
   * 2. Render Kartu Gerbong pada Halaman Penumpang (Urut Ranking Dinamis Terendah ke Tertinggi)
   * 
   * @param {Array<Object>} rankedCarriages 
   * @param {boolean} isAvailable 
   */
  function renderCarriages(rankedCarriages, isAvailable) {
    var container = document.getElementById('carriage-grid');
    if (!container) return;

    // Kondisi Khusus: Data Tidak Tersedia (Section 3.E)
    if (!isAvailable || !rankedCarriages || rankedCarriages.length === 0) {
      var emptyCarriages = KRL.Constants.CARRIAGE_IDS;
      var unavailableHtml = emptyCarriages.map(function (cid) {
        return `
          <div class="carriage-card density-unavailable">
            <div class="carriage-header">
              <span class="carriage-title">Gerbong ${cid}</span>
              <span class="carriage-rank">Rank: --</span>
            </div>
            <div class="badges-row">
              <span class="badge badge-unavailable">Data Tidak Tersedia</span>
            </div>
            <div class="carriage-metric">
              <div class="percent-display">--%</div>
              <div class="category-display color-text-muted">Tidak Tersedia</div>
            </div>
            <div class="carriage-progress-bg">
              <div class="carriage-progress-bar" style="width: 0%;"></div>
            </div>
            <div class="carriage-details">
              <div><strong>Jumlah Penumpang:</strong> -- orang</div>
              <div><strong>Kapasitas Asumsi:</strong> 250 orang</div>
              <div class="source-tag">Sumber: ${KRL.Constants.SOURCE_TYPE}</div>
            </div>
          </div>
        `;
      }).join('');

      container.innerHTML = unavailableHtml;
      return;
    }

    // Tampilkan sesuai ranking urutan kepadatan menaik (KOREKSI TEMUAN QC)
    var sortedByRank = rankedCarriages.slice().sort(function (a, b) {
      return a.recommendation_rank - b.recommendation_rank;
    });

    var html = sortedByRank.map(function (c) {
      var overCapBadge = c.is_over_capacity ? 
        `<span class="badge badge-over">⚠️ ${KRL.Constants.MESSAGES.OVER_CAPACITY_WARNING}</span>` : '';
      
      var recBadge = c.is_most_recommended ? 
        `<span class="badge badge-recommended">★ ${KRL.Constants.MESSAGES.MOST_RECOMMENDED}</span>` : '';

      return `
        <div class="carriage-card ${c.css_class} ${c.is_over_capacity ? 'border-over' : ''}">
          <div class="carriage-header">
            <span class="carriage-title">Gerbong ${c.carriage_id}</span>
            <span class="carriage-rank">Rank #${c.recommendation_rank}</span>
          </div>

          <div class="badges-row">
            ${recBadge}
            ${overCapBadge}
          </div>

          <div class="carriage-metric">
            <div class="percent-display">${c.formatted_percent}</div>
            <div class="category-display color-${c.css_class}">${c.category_label}</div>
          </div>

          <div class="carriage-progress-bg">
            <div class="carriage-progress-bar bar-${c.css_class}" style="width: ${Math.min(c.occupancy_percent, 100)}%;"></div>
          </div>

          <div class="carriage-details">
            <div><strong>Jumlah Penumpang:</strong> ${c.passenger_count} orang</div>
            <div><strong>Kapasitas Asumsi:</strong> ${c.assumed_capacity} orang</div>
            <div class="source-tag">Sumber: ${KRL.Constants.SOURCE_TYPE}</div>
          </div>
        </div>
      `;
    }).join('');

    container.innerHTML = html;
  }

  /**
   * 3. Render Ringkasan Terendah & Tertinggi (Dual Summary) & Banner Peringatan
   * Memenuhi Butir 2 & 4 Catatan Revisi Dosen:
   * - Informasi gerbong dengan kepadatan terendah (Paling Lengang / Rekomendasi Utama)
   * - Informasi gerbong dengan kepadatan tertinggi (Terpadat / Perlu Dihindari)
   * 
   * @param {Object} recommendationResult 
   */
  function renderRecommendationSection(recommendationResult) {
    var recContainer = document.getElementById('recommendation-content');
    var alertContainer = document.getElementById('warning-banner-container');
    if (!recContainer || !alertContainer) return;

    if (!recommendationResult.isAvailable) {
      recContainer.innerHTML = `
        <div class="rec-card rec-unavailable">
          <div class="rec-badge" style="background: #94a3b8;">STATUS REKOMENDASI</div>
          <h3 class="rec-title" style="color: #64748b;">${KRL.Constants.MESSAGES.DATA_UNAVAILABLE}</h3>
          <p class="rec-desc">
            Rekomendasi gerbong dihentikan sementara karena data tidak valid atau belum tersedia. Sistem menolak menampilkan estimasi lama.
          </p>
          <div class="rec-order-box">
            <span class="order-label">Urutan Rekomendasi:</span>
            <div class="order-flow" style="color: #94a3b8;">-- Tidak Ada Rekomendasi --</div>
          </div>
        </div>
      `;
      alertContainer.innerHTML = '';
      return;
    }

    var best = recommendationResult.lowestDensity || recommendationResult.mostRecommended;
    var worst = recommendationResult.highestDensity || recommendationResult.rankedCarriages[recommendationResult.rankedCarriages.length - 1];
    
    var allRankedText = recommendationResult.rankedCarriages.map(function (c) {
      return `<strong>${c.carriage_id}</strong> (${c.formatted_percent})`;
    }).join(' &rarr; ');

    recContainer.innerHTML = `
      <div class="dual-summary-grid">
        
        <!-- KARTU 1: GERBONG PALING LENGANG (REKOMENDASI UTAMA) -->
        <div class="rec-card rec-card-lowest ${best.css_class}">
          <div class="rec-badge badge-lowest">★ PALING LENGANG (REKOMENDASI UTAMA)</div>
          <h3 class="rec-title">Gerbong ${best.carriage_id} &mdash; ${best.formatted_percent}</h3>
          <div class="rec-category-tag color-${best.css_class}">Kategori: <strong>${best.category_label}</strong> (${best.passenger_count} / ${best.assumed_capacity} orang)</div>
          <p class="rec-desc">
            Gerbong <strong>${best.carriage_id}</strong> memiliki kepadatan terendah saat ini (${best.formatted_percent}). 
            <strong>Paling leluasa untuk ditempati</strong> demi kenyamanan perjalanan Anda.
          </p>
          <div class="rec-order-box">
            <span class="order-label">Urutan Prioritas Gerbong (Terendah ke Tertinggi):</span>
            <div class="order-flow">${allRankedText}</div>
          </div>
          <p class="rec-disclaimer">
            <em>* Rekomendasi disusun objektif berdasarkan persentase kepadatan terendah untuk pemerataan penumpang KRL.</em>
          </p>
        </div>

        <!-- KARTU 2: GERBONG PALING PADAT (HINDARI) -->
        <div class="rec-card rec-card-highest ${worst.css_class} ${worst.is_over_capacity ? 'border-over' : ''}">
          <div class="rec-badge badge-highest">⚠️ KEPADATAN TERTINGGI (TERPADAT)</div>
          <h3 class="rec-title">Gerbong ${worst.carriage_id} &mdash; ${worst.formatted_percent}</h3>
          <div class="rec-category-tag color-${worst.css_class}">
            Kategori: <strong>${worst.category_label}</strong> 
            ${worst.is_over_capacity ? '<span style="color:#b91c1c; font-weight:800;">(⚠️ Melebihi Kapasitas)</span>' : ''}
            (${worst.passenger_count} / ${worst.assumed_capacity} orang)
          </div>
          <p class="rec-desc">
            Gerbong <strong>${worst.carriage_id}</strong> merupakan gerbong paling padat di rangkaian saat ini (${worst.formatted_percent}).
          </p>
          <div class="rec-advice-box">
            <span class="advice-label">Saran Petugas / Sistem:</span>
            <div class="advice-text">
              Hindari masuk ke <strong>Gerbong ${worst.carriage_id}</strong>. Silakan beralih ke <strong>Gerbong ${best.carriage_id}</strong> atau gerbong lain dengan indikator hijau/kuning.
            </div>
          </div>
          <p class="rec-disclaimer" style="margin-top: 8px;">
            <em>* Informasi disajikan transparan untuk mencegah penumpukan penumpang pada pintu masuk tertentu di peron.</em>
          </p>
        </div>

      </div>
    `;

    // Render Warning Banner jika ada (FR-MVP-06 & FR-MVP-08)
    if (recommendationResult.warningBanner) {
      var bannerClass = recommendationResult.warningBanner.type === 'ALL_HIGH' ? 'alert-danger' : 'alert-warning';
      alertContainer.innerHTML = `
        <div class="alert ${bannerClass}">
          <strong>⚠️ ${recommendationResult.warningBanner.message}</strong>
          <p>${recommendationResult.warningBanner.description}</p>
        </div>
      `;
    } else {
      alertContainer.innerHTML = '';
    }
  }

  /**
   * 4. Render Log Perubahan Data Kepadatan per Gerbong (Interval 10 Detik)
   * Memenuhi Butir 5 Catatan Dosen:
   * Menampilkan Waktu pembaruan, Nama gerbong, Persentase kepadatan, dan Kategori kepadatan.
   */
  function renderPassengerCarriageLogs() {
    var tbody = document.getElementById('passenger-carriage-logs-body');
    if (!tbody) return;

    var snapshots = KRL.HistoryStore.getSnapshots();
    if (!snapshots || snapshots.length === 0) {
      tbody.innerHTML = '<tr><td colspan="5" class="text-center text-muted">Belum ada pembaruan log. Tekan "Mulai Simulasi" di Panel Petugas.</td></tr>';
      return;
    }

    // Ambil maksimal 4 snapshot terakhir (4 x 6 gerbong = 24 baris log terkini)
    var recentSnapshots = snapshots.slice(-4).reverse();
    var rows = [];

    recentSnapshots.forEach(function (snap) {
      var timeStr = KRL.Calculator.formatWibTime(snap.timestamp);
      var carriages = snap.ranked_carriages || [];

      // Tampilkan urut fisik K1 sampai K6 agar mudah diaudit
      var sortedByCid = carriages.slice().sort(function (a, b) {
        return a.carriage_id.localeCompare(b.carriage_id);
      });

      sortedByCid.forEach(function (c) {
        var statusBadge = '';
        if (c.is_most_recommended) {
          statusBadge = '<span class="badge badge-low">★ Rekomendasi Utama (Lengang)</span>';
        } else if (c.is_over_capacity) {
          statusBadge = '<span class="badge badge-over">⚠️ Melebihi Kapasitas</span>';
        } else if (c.recommendation_rank === 6) {
          statusBadge = '<span class="badge badge-high">⚠️ Terpadat</span>';
        } else {
          statusBadge = `<span class="badge badge-normal">Rank #${c.recommendation_rank}</span>`;
        }

        var catBadge = `<span class="badge badge-${c.category_id.toLowerCase().substring(0, 3)}">${c.category_label}</span>`;

        rows.push(`
          <tr>
            <td><strong>${timeStr}</strong> <small style="color:#64748b;">(Tick #${snap.tick_index})</small></td>
            <td><strong>Gerbong ${c.carriage_id}</strong></td>
            <td><strong>${c.formatted_percent}</strong> <small style="color:#64748b;">(${c.passenger_count}/250 org)</small></td>
            <td>${catBadge}</td>
            <td>${statusBadge}</td>
          </tr>
        `);
      });
    });

    tbody.innerHTML = rows.join('');
  }

  /**
   * Mengatur waktu pembaruan tampilan publik dalam zona waktu WIB.
   * 
   * @param {string|number|Date} timestamp 
   * @param {string} [extraText] 
   */
  function updateLastUpdateHeader(timestamp, extraText) {
    var updateTimeElem = document.getElementById('last-update-time');
    if (updateTimeElem) {
      var wibStr = KRL.Calculator.formatWibTime(timestamp || new Date());
      updateTimeElem.textContent = wibStr + (extraText ? ' ' + extraText : '');
    }
  }

  /**
   * Inisialisasi engine dan aplikasi.
   */
  function initApp() {
    // 1. Inisialisasi navigasi tab SPA
    KRL.Navigation.initNavigation();

    // 2. Buat instance SimulationEngine
    engineInstance = new KRL.SimulationEngine({
      onTick: function (tickData) {
        renderTrainFormation(tickData.recommendation.physicalCarriages, tickData.recommendation.isAvailable);
        renderCarriages(tickData.recommendation.rankedCarriages, tickData.recommendation.isAvailable);
        renderRecommendationSection(tickData.recommendation);
        renderPassengerCarriageLogs();

        KRL.SimulationView.updateTelemetryCards(tickData.engineState);
        KRL.SimulationView.renderSnapshotTable();

        // Update waktu pembaruan sesuai timestamp snapshot WIB
        updateLastUpdateHeader(tickData.snapshotPackage.timestamp);
      },
      onStatusChange: function (state) {
        KRL.SimulationView.updateTelemetryCards(state);
        KRL.SimulationView.renderTransitionLogs();
        if (state.status === 'STOPPED') {
          updateLastUpdateHeader(new Date(), '(Simulasi Berhenti)');
        }
      },
      onScenarioTransition: function () {
        KRL.SimulationView.renderTransitionLogs();
      }
    });

    // 3. Inisialisasi SimulationView pada panel petugas
    KRL.SimulationView.initSimulationView(engineInstance);

    // 4. Render tampilan awal sebelum simulasi dimulai (default Rendah tick 0)
    var initialPass = KRL.Presets.getDeterministicPassengers('LOW', 0);
    var initDataset = KRL.Constants.CARRIAGE_IDS.map(function (cid) {
      return {
        carriage_id: cid,
        passenger_count: initialPass[cid],
        assumed_capacity: KRL.Constants.CAPACITY_PER_CARRIAGE,
        source_type: 'SIMULATION'
      };
    });
    var initialRec = KRL.Recommender.generateRecommendations(initDataset, {
      trainset_id: KRL.Constants.TRAINSET_ID,
      trip_id: KRL.Constants.TRIP_ID,
      source_type: 'SIMULATION'
    });

    renderTrainFormation(initialRec.physicalCarriages, initialRec.isAvailable);
    renderCarriages(initialRec.rankedCarriages, initialRec.isAvailable);
    renderRecommendationSection(initialRec);
    renderPassengerCarriageLogs();

    updateLastUpdateHeader(new Date(), '(Simulasi Belum Dimulai)');
  }

  document.addEventListener('DOMContentLoaded', initApp);

  root.KRL = KRL;
  root.KRL.App = {
    getEngine: function () { return engineInstance; },
    renderTrainFormation: renderTrainFormation,
    renderCarriages: renderCarriages,
    renderRecommendationSection: renderRecommendationSection,
    renderPassengerCarriageLogs: renderPassengerCarriageLogs,
    updateLastUpdateHeader: updateLastUpdateHeader
  };
})(typeof self !== 'undefined' ? self : this);
