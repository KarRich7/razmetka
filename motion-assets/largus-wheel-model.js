/* Independent, scalable Largus wheel model.
 * Every circle, brake disc and spoke is concentric around the same axle
 * (150, 150). Only the two rotating groups turn; the caliper and lighting do not.
 * Two instances are created with distinct SVG gradient identifiers.
 */
(() => {
  const at = (angle, radius) => {
    const a = angle * Math.PI / 180;
    return [150 + Math.sin(a) * radius, 150 - Math.cos(a) * radius];
  };

  function makeWheelModel(id) {
    const ref = name => `url(#${id}-${name})`;

    const tread = Array.from({length: 48}, (_, i) => `
      <path d="M 150 9 L 150 15" transform="rotate(${i * 7.5} 150 150)"
        stroke="${i % 3 === 0 ? '#34373a' : '#27292d'}" stroke-width="${i % 2 ? 1.8 : 1.2}" opacity=".45" />
    `).join('');

    const rotorHoles = Array.from({length: 24}, (_, i) => {
      const [x,y] = at(i * 15, 78);
      return `<circle cx="${x.toFixed(2)}" cy="${y.toFixed(2)}" r="2.5" fill="#191d21" stroke="#c0c4c6" stroke-width=".75" opacity=".85"/>`;
    }).join('');

    const spokes = Array.from({length: 10}, (_, i) => `
      <g transform="rotate(${i * 36} 150 150)">
        <!-- Dark extruded edges, then the brushed/painted front face -->
        <path d="M 139 131 Q 137 107 131 63 L 144 46 L 147 132 Z"
          fill="#050609" stroke="#0b0d10" stroke-width="1.8"/>
        <path d="M 161 131 Q 163 107 169 63 L 156 46 L 153 132 Z"
          fill="#06080b" stroke="#0b0d10" stroke-width="1.8"/>
        <path d="M 141 130 L 136 66 Q 135 56 142 48 L 147 128 Z"
          fill="${ref('spoke')}" stroke="#030406" stroke-width="1.3"/>
        <path d="M 159 130 L 164 66 Q 165 56 158 48 L 153 128 Z"
          fill="${ref('spokeReverse')}" stroke="#030406" stroke-width="1.3"/>
        <path d="M 140 66 L 143 52 L 146 129" fill="none" stroke="#abb0b7" stroke-width="1.15" opacity=".62"/>
        <path d="M 160 66 L 157 52 L 154 129" fill="none" stroke="#767d86" stroke-width="1.15" opacity=".45"/>
        <path d="M 139 54 Q 150 49 161 54" stroke="#6b7078" stroke-width="2" opacity=".55" fill="none"/>
      </g>
    `).join('');

    const lugBolts = Array.from({length: 5}, (_, i) => {
      const [x,y] = at(i * 72, 25);
      return `<circle cx="${x.toFixed(2)}" cy="${y.toFixed(2)}" r="4.3" fill="${ref('bolt')}" stroke="#070a0d" stroke-width="1.15"/>
        <circle cx="${(x-0.8).toFixed(2)}" cy="${(y-0.8).toFixed(2)}" r="1.2" fill="#dde2e5" opacity=".7"/>`;
    }).join('');

    return `
      <svg viewBox="0 0 300 300" width="100%" height="100%" aria-hidden="true" xmlns="http://www.w3.org/2000/svg">
        <defs>
          <radialGradient id="${id}-rubber" cx="32%" cy="26%" r="81%">
            <stop stop-color="#414348"/><stop offset=".45" stop-color="#181b20"/>
            <stop offset=".77" stop-color="#0d0f13"/><stop offset=".93" stop-color="#272a2f"/>
            <stop offset="1" stop-color="#080a0c"/>
          </radialGradient>
          <radialGradient id="${id}-sidewall" cx="39%" cy="30%" r="79%">
            <stop stop-color="#35383d"/><stop offset=".5" stop-color="#111419"/>
            <stop offset=".83" stop-color="#090b0f"/><stop offset="1" stop-color="#25292d"/>
          </radialGradient>
          <linearGradient id="${id}-metal" x1="5%" y1="0%" x2="92%" y2="100%">
            <stop stop-color="#6a7178"/><stop offset=".16" stop-color="#12151a"/>
            <stop offset=".37" stop-color="#636a72"/><stop offset=".56" stop-color="#07090d"/>
            <stop offset=".77" stop-color="#363b42"/><stop offset="1" stop-color="#06080b"/>
          </linearGradient>
          <linearGradient id="${id}-spoke" x1="0%" y1="0%" x2="100%" y2="20%">
            <stop stop-color="#05070a"/><stop offset=".25" stop-color="#4a505a"/>
            <stop offset=".46" stop-color="#101319"/><stop offset=".75" stop-color="#05070a"/>
            <stop offset="1" stop-color="#333941"/>
          </linearGradient>
          <linearGradient id="${id}-spokeReverse" x1="100%" y1="0%" x2="0%" y2="25%">
            <stop stop-color="#05070a"/><stop offset=".25" stop-color="#242b34"/>
            <stop offset=".55" stop-color="#090b10"/><stop offset=".78" stop-color="#5b6269"/>
            <stop offset="1" stop-color="#080a0e"/>
          </linearGradient>
          <radialGradient id="${id}-disc">
            <stop stop-color="#40474e"/><stop offset=".43" stop-color="#8c9295"/>
            <stop offset=".72" stop-color="#ced1d1"/><stop offset=".91" stop-color="#878e91"/>
            <stop offset="1" stop-color="#343a40"/>
          </radialGradient>
          <linearGradient id="${id}-yellow" x1="0%" y1="0%" x2="100%" y2="100%">
            <stop stop-color="#fff05c"/><stop offset=".38" stop-color="#ffd20d"/>
            <stop offset=".7" stop-color="#e9a000"/><stop offset="1" stop-color="#a66d00"/>
          </linearGradient>
          <radialGradient id="${id}-hub" cx="34%" cy="22%" r="84%">
            <stop stop-color="#474d53"/><stop offset=".45" stop-color="#191c21"/>
            <stop offset=".94" stop-color="#06070a"/><stop offset="1" stop-color="#353b42"/>
          </radialGradient>
          <linearGradient id="${id}-bolt" x1="0" y1="0" x2="1" y2="1">
            <stop stop-color="#f1f3f3"/><stop offset=".45" stop-color="#6d767e"/><stop offset="1" stop-color="#12161a"/>
          </linearGradient>
        </defs>

        <!-- Tire: real circular profile, fixed illumination, no photographic distortion. -->
        <circle cx="150" cy="150" r="145" fill="#080a0d"/>
        <circle cx="150" cy="150" r="141" fill="${ref('rubber')}" stroke="#050608" stroke-width="3"/>
        <g class="wheel-tread" data-spin>${tread}</g>
        <circle cx="150" cy="150" r="132" fill="none" stroke="#393d43" stroke-width="2.8" opacity=".62"/>
        <circle cx="150" cy="150" r="125" fill="${ref('sidewall')}" stroke="#0e1116" stroke-width="3"/>
        <circle cx="150" cy="150" r="114" fill="#06080b" stroke="#3a3f45" stroke-width="2.5"/>
        <circle cx="150" cy="150" r="108" fill="${ref('metal')}" stroke="#0a0d11" stroke-width="3"/>
        <circle cx="150" cy="150" r="100" fill="#090b10" stroke="#747980" stroke-width="1.7"/>

        <!-- Brake rotor rotates; yellow brake caliper remains bolted in place. -->
        <g class="wheel-rotor" data-spin>
          <circle cx="150" cy="150" r="90" fill="${ref('disc')}" stroke="#171c20" stroke-width="4"/>
          <circle cx="150" cy="150" r="83" fill="none" stroke="#e6e7e6" stroke-width="1.3" opacity=".66"/>
          <circle cx="150" cy="150" r="64" fill="none" stroke="#626b72" stroke-width="1.5"/>
          ${rotorHoles}
          <circle cx="150" cy="150" r="31" fill="#535a60" stroke="#181c21" stroke-width="3"/>
        </g>
        <g class="wheel-fixed-caliper">
          <path d="M 76 105 Q 61 107 59 125 L 57 174 Q 58 193 74 196 L 87 191 L 91 180 L 91 120 L 84 108 Z"
            fill="#171a1d" stroke="#090a0b" stroke-width="4"/>
          <path d="M 72 111 Q 65 116 64 133 L 64 168 Q 65 183 73 190 L 86 184 L 87 121 Z"
            fill="${ref('yellow')}" stroke="#9c6800" stroke-width="1.8"/>
          <path d="M 69 118 L 82 115 M 68 181 L 83 186" stroke="#fff6a5" stroke-width="2" opacity=".7"/>
          <path d="M 74 145 L 84 143 L 84 155 L 74 158 Z" fill="#5b4207" opacity=".4"/>
        </g>

        <!-- Recessed black alloy rim, with separately extruded double spokes. -->
        <g class="wheel-alloy" data-spin>
          <circle cx="150" cy="150" r="98" fill="none" stroke="#0d1016" stroke-width="3"/>
          ${spokes}
          <circle cx="150" cy="150" r="31" fill="${ref('metal')}" stroke="#07090e" stroke-width="3"/>
          ${lugBolts}
          <circle cx="150" cy="150" r="19.8" fill="${ref('hub')}" stroke="#777d81" stroke-width="1.4"/>
          <ellipse cx="145" cy="143.5" rx="9" ry="5.2" fill="#a9afb7" opacity=".16"/>
          <circle cx="150" cy="150" r="6" fill="#07090b" stroke="#363c43" stroke-width="1"/>
        </g>
        <!-- Fixed light glint; this does not orbit when the vehicle moves. -->
        <path d="M 58 82 A 122 122 0 0 1 102 37" fill="none" stroke="#aab0b4" stroke-width="2.4" opacity=".13" stroke-linecap="round"/>
      </svg>
    `;
  }

  window.makeLargusWheelModel = makeWheelModel;
})();
