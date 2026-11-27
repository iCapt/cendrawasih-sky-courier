// Cendrawasih Sky Courier — the HUD.
// DOM readouts for the big numbers (ALT / SPD / HDG / VSI / throttle /
// fuel), a compass strip, a 6-gauge instrument cluster drawn on a 2D
// canvas, the mission objective line, toasts, and the debrief panel.
// Everything here is plain DOM + canvas so the instruments stay crisp
// and readable in a screenshot.

export class Hud {
  constructor(document) {
    this.doc = document;
    this.el = (id) => document.getElementById(id);
    this.gauges = this.el('gauges');
    this.gaugeCtx = this.gauges.getContext('2d');
    this.compassStrip = this.el('compass-strip');
    this.buildCompass();
    this.lastObjective = '';
  }

  buildCompass() {
    // A strip of tick marks and cardinal labels, 360 degrees wide twice
    // over so it can scroll seamlessly with heading.
    const labels = { 0: 'N', 45: 'NE', 90: 'E', 135: 'SE', 180: 'S', 225: 'SW', 270: 'W', 315: 'NW' };
    let html = '';
    for (let deg = 0; deg < 720; deg += 5) {
      const d = deg % 360;
      const major = d % 45 === 0;
      const label = labels[d] || (d % 90 === 0 ? String(d).padStart(3, '0') : '');
      html += `<span class="tick${major ? ' major' : ''}" style="left:${deg * 2}px">${label}</span>`;
    }
    this.compassStrip.innerHTML = html;
  }

  setVisible(visible) {
    this.el('hud').style.display = visible ? 'block' : 'none';
  }

  showMenu(bestScores) {
    this.el('menu').style.display = 'flex';
    this.el('debrief').style.display = 'none';
    const list = this.el('best-list');
    list.innerHTML = bestScores
      .map((b) => `<div class="best-row"><span>${b.name}</span><span>${b.score}</span></div>`)
      .join('');
  }

  hideMenu() {
    this.el('menu').style.display = 'none';
  }

  showDebrief(debrief) {
    const panel = this.el('debrief');
    this.el('debrief-title').textContent = debrief.title;
    this.el('debrief-sub').textContent = debrief.subtitle;
    this.el('debrief-rows').innerHTML = debrief.rows
      .map((r) => `<div class="debrief-row"><span>${r[0]}</span><b>${r[1]}</b></div>`)
      .join('');
    this.el('debrief-score').textContent = debrief.score;
    this.el('debrief-best').textContent = debrief.best != null
      ? `Best: ${debrief.best}` : '';
    panel.style.display = 'flex';
  }

  hideDebrief() {
    this.el('debrief').style.display = 'none';
  }

  toast(message, ms = 2600) {
    const toast = this.el('toast');
    toast.textContent = message;
    toast.style.opacity = '1';
    clearTimeout(this.toastTimer);
    this.toastTimer = setTimeout(() => { toast.style.opacity = '0'; }, ms);
  }

  setObjective(text) {
    if (text !== this.lastObjective) {
      this.lastObjective = text;
      this.el('objective').textContent = text;
    }
  }

  setPaused(paused) {
    this.el('paused').style.display = paused ? 'flex' : 'none';
  }

  setTargetArrow(angleDeg, visible) {
    const arrow = this.el('target-arrow');
    arrow.style.display = visible ? 'block' : 'none';
    arrow.style.transform = `translate(-50%, -50%) rotate(${angleDeg}deg)`;
  }

  update(plane, mission, wind, time) {
    this.el('hud-alt').textContent = String(plane.altitudeFeet).padStart(4, '0');
    this.el('hud-spd').textContent = String(plane.speedKnots).padStart(3, '0');
    this.el('hud-hdg').textContent = String(Math.round(plane.headingDegrees)).padStart(3, '0');
    const vsiFpm = Math.round(plane.verticalSpeed * 196.85);
    this.el('hud-vsi').textContent = (vsiFpm >= 0 ? '+' : '') + vsiFpm;
    this.el('hud-thr').style.width = `${Math.round(plane.throttle * 100)}%`;
    this.el('hud-thr-num').textContent = `${Math.round(plane.throttle * 100)}%`;
    this.el('hud-fuel').style.width = `${Math.round(plane.fuel)}%`;
    this.el('hud-fuel-num').textContent = `${Math.round(plane.fuel)}%`;
    this.el('hud-fuel').classList.toggle('low', plane.fuel < 25);
    this.el('hud-wind').textContent = `${Math.round(Math.hypot(wind.x, wind.z) * 1.94)} kt`;
    this.el('hud-clock').textContent = mission.clockText;
    // Compass: scroll the strip so the current heading stays centred.
    const heading = plane.headingDegrees;
    this.compassStrip.style.transform = `translateX(${200 - heading * 2}px)`;
    this.drawGauges(plane, time);
  }

  drawGauge(cx, cy, radius, label, value, min, max, unit, zones) {
    const ctx = this.gaugeCtx;
    ctx.save();
    ctx.translate(cx, cy);
    // Face
    ctx.beginPath();
    ctx.arc(0, 0, radius, 0, Math.PI * 2);
    ctx.fillStyle = 'rgba(8, 12, 20, 0.85)';
    ctx.fill();
    ctx.lineWidth = 2;
    ctx.strokeStyle = '#5a6a7a';
    ctx.stroke();
    // Zones (arcs)
    for (const zone of zones || []) {
      ctx.beginPath();
      ctx.arc(0, 0, radius - 4, zone.from, zone.to);
      ctx.lineWidth = 4;
      ctx.strokeStyle = zone.color;
      ctx.stroke();
    }
    // Ticks
    ctx.lineWidth = 1;
    ctx.strokeStyle = '#c8d4de';
    for (let i = 0; i <= 10; i++) {
      const a = Math.PI * 0.75 + (i / 10) * Math.PI * 1.5;
      ctx.beginPath();
      ctx.moveTo(Math.cos(a) * (radius - 8), Math.sin(a) * (radius - 8));
      ctx.lineTo(Math.cos(a) * (radius - 3), Math.sin(a) * (radius - 3));
      ctx.stroke();
    }
    // Needle
    const frac = Math.max(0, Math.min(1, (value - min) / (max - min)));
    const angle = Math.PI * 0.75 + frac * Math.PI * 1.5;
    ctx.beginPath();
    ctx.moveTo(0, 0);
    ctx.lineTo(Math.cos(angle) * (radius - 10), Math.sin(angle) * (radius - 10));
    ctx.lineWidth = 2.5;
    ctx.strokeStyle = '#ffb347';
    ctx.stroke();
    ctx.beginPath();
    ctx.arc(0, 0, 3, 0, Math.PI * 2);
    ctx.fillStyle = '#ffb347';
    ctx.fill();
    // Label + value
    ctx.fillStyle = '#c8d4de';
    ctx.font = 'bold 9px system-ui, sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText(label, 0, radius * 0.42);
    ctx.fillStyle = '#ffffff';
    ctx.font = 'bold 11px system-ui, sans-serif';
    ctx.fillText(`${Math.round(value)}${unit}`, 0, radius * 0.68);
    ctx.restore();
  }

  drawGauges(plane, time) {
    const ctx = this.gaugeCtx;
    ctx.clearRect(0, 0, this.gauges.width, this.gauges.height);
    const r = 34;
    const y = 42;
    const xs = [42, 122, 202];
    const y2 = 122;
    // Row 1: airspeed, altitude, vertical speed
    this.drawGauge(xs[0], y, r, 'AIRSPEED', plane.speedKnots, 0, 140, ' kt',
      [{ from: Math.PI * 0.75 + 0.82 * Math.PI * 1.5, to: Math.PI * 0.75 + Math.PI * 1.5, color: '#e5484d' }]);
    this.drawGauge(xs[1], y, r, 'ALTITUDE', plane.altitudeFeet, 0, 3000, ' ft');
    this.drawGauge(xs[2], y, r, 'VERT SPEED', plane.verticalSpeed * 196.85, -2000, 2000, ' fpm');
    // Row 2: turn coordinator (bank), fuel, RPM
    this.drawTurnCoordinator(xs[0], y2, r, plane.roll, time);
    this.drawGauge(xs[1], y2, r, 'FUEL', plane.fuel, 0, 100, '%',
      [{ from: Math.PI * 0.75, to: Math.PI * 0.75 + 0.25 * Math.PI * 1.5, color: '#e5484d' }]);
    this.drawGauge(xs[2], y2, r, 'ENGINE', plane.rpm, 0, 120, ' rpm');
  }

  drawTurnCoordinator(cx, cy, radius, roll, time) {
    const ctx = this.gaugeCtx;
    ctx.save();
    ctx.translate(cx, cy);
    ctx.beginPath();
    ctx.arc(0, 0, radius, 0, Math.PI * 2);
    ctx.fillStyle = 'rgba(8, 12, 20, 0.85)';
    ctx.fill();
    ctx.lineWidth = 2;
    ctx.strokeStyle = '#5a6a7a';
    ctx.stroke();
    // Bank marks
    ctx.strokeStyle = '#c8d4de';
    ctx.lineWidth = 1.5;
    for (const deg of [-45, -20, 0, 20, 45]) {
      const a = -Math.PI / 2 + (deg * Math.PI) / 180;
      ctx.beginPath();
      ctx.moveTo(Math.cos(a) * (radius - 9), Math.sin(a) * (radius - 9));
      ctx.lineTo(Math.cos(a) * (radius - 3), Math.sin(a) * (radius - 3));
      ctx.stroke();
    }
    // Little aeroplane that banks with the plane.
    ctx.save();
    ctx.rotate(roll);
    ctx.fillStyle = '#ffb347';
    ctx.beginPath();
    ctx.moveTo(0, -14);
    ctx.lineTo(4, 2);
    ctx.lineTo(16, 2);
    ctx.lineTo(16, 6);
    ctx.lineTo(4, 6);
    ctx.lineTo(3, 12);
    ctx.lineTo(-3, 12);
    ctx.lineTo(-4, 6);
    ctx.lineTo(-16, 6);
    ctx.lineTo(-16, 2);
    ctx.lineTo(-4, 2);
    ctx.closePath();
    ctx.fill();
    ctx.restore();
    // Slip ball: slides with the turn rate.
    const ballX = Math.max(-14, Math.min(14, Math.sin(roll) * 26));
    ctx.beginPath();
    ctx.arc(ballX, radius - 12, 4, 0, Math.PI * 2);
    ctx.fillStyle = '#e8f4ff';
    ctx.fill();
    ctx.fillStyle = '#c8d4de';
    ctx.font = 'bold 9px system-ui, sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText('TURN', 0, radius * 0.62);
    ctx.restore();
  }
}
