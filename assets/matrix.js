/* Ritaren och smakprovet.
 *
 * Det här är en ritare, ingenting mer. Uppgifterna kommer färdiga ur
 * assets/puzzles.json, exporterade från MatrixCore med `swift run
 * matrix-export`. Ingen regel, ingen generator och ingen validering finns
 * här. Geometrin speglar MatrixRender/FigureGeometry.swift: samma rum på
 * 100 × 100, samma radier, samma lägen. */
(function () {
  "use strict";

  /* ---- Geometri, speglar FigureGeometry.swift ------------------------ */

  var sizeScale = [0.50, 0.64, 0.78, 0.92, 1.06];
  var baseRadius = { 1: 20, 2: 10.5, 3: 10, 4: 10, 5: 8 };
  var layout = {
    1: [[50, 50]],
    2: [[35, 50], [65, 50]],
    3: [[50, 37], [37, 62], [63, 62]],
    4: [[38, 38], [62, 38], [38, 62], [62, 62]],
    5: [[33, 33], [67, 33], [50, 50], [33, 67], [67, 67]]
  };
  var slots = [[19, 19], [50, 15], [81, 19], [85, 50], [81, 81], [50, 85], [19, 81], [15, 50]];
  /* Ringen, rastret och behållaren, speglar samma namn i FigureGeometry. */
  var ringRadius = 24;
  var ringScale_ = [0.60, 0.72, 0.84, 0.96, 1.08];
  var gridPlaces = [[25, 25], [50, 25], [75, 25], [25, 50], [50, 50], [75, 50], [25, 75], [50, 75], [75, 75]];
  var gridRadius = 13;
  var containerLength = 56, containerWidth = 26, glyphOffset = 15, glyphRadius = 6.5;
  var rowOffset = 24, tokenRadius = 7;
  var crossArm = 22, crossFieldOffset = 30, crossTokenRadius = 6.5;
  function ringAngle(index) { return (-90 + 45 * index) * Math.PI / 180; }
  var dividerHalfLength = 30, dividerOffset = 13, dividerDotRadius = 4;
  var dividerSpacing = [[], [0], [-9, 9], [-17, 0, 17], [-21, -7, 7, 21]];
  var pathStep = 22, pathDotRadius = 4.5;
  /* Banornas punkter i rastret, speglar PathGeometry.points. */
  var pathShapes = {
    corner: [[-1, -1], [-1, 1], [1, 1]],
    zigzag: [[-1, 0], [0, 0], [0, 1], [1, 1]],
    zigzagMirrored: [[1, 0], [0, 0], [0, 1], [-1, 1]],
    cup: [[-1, -1], [-1, 1], [1, 1], [1, -1]]
  };
  function pathPoints(shape, turn) {
    var points = pathShapes[shape] || pathShapes.corner;
    for (var t = 0; t < ((turn % 4) + 4) % 4; t++) points = points.map(function (p) { return [-p[1], p[0]]; });
    return points;
  }
  var segments = [
    [[10, 10], [90, 10]], [[90, 10], [90, 90]], [[90, 90], [10, 90]], [[10, 90], [10, 10]],
    [[10, 10], [26, 26]], [[90, 10], [74, 26]], [[90, 90], [74, 74]], [[10, 90], [26, 74]]
  ];

  function clearance(count) {
    var centers = layout[count];
    if (!centers || centers.length < 2) return null;
    var nearest = Infinity;
    for (var i = 0; i < centers.length; i++) {
      for (var j = i + 1; j < centers.length; j++) {
        var dx = centers[i][0] - centers[j][0], dy = centers[i][1] - centers[j][1];
        // Längs axlarna, som figurens storlek mäts; se FigureGeometry.clearance.
        nearest = Math.min(nearest, Math.max(Math.abs(dx), Math.abs(dy)));
      }
    }
    return nearest / 2 - 1.6;
  }

  function polygon(sides, radius, offset) {
    var points = [];
    for (var i = 0; i < sides; i++) {
      var a = (offset + i * 360 / sides) * Math.PI / 180;
      points.push([radius * Math.cos(a), radius * Math.sin(a)]);
    }
    return points;
  }

  function star(count, outer, inner) {
    var points = [];
    for (var i = 0; i < count * 2; i++) {
      var r = i % 2 === 0 ? outer : inner;
      var a = (-90 + i * 180 / count) * Math.PI / 180;
      points.push([r * Math.cos(a), r * Math.sin(a)]);
    }
    return points;
  }

  function arc(cx, cy, radius, from, to, steps) {
    steps = steps || 48;
    var points = [];
    for (var s = 0; s <= steps; s++) {
      var a = from + (to - from) * s / steps;
      points.push([cx + radius * Math.cos(a), cy + radius * Math.sin(a)]);
    }
    return points;
  }

  function bezier(p0, p1, p2, p3, steps) {
    var points = [];
    for (var s = 1; s <= steps; s++) {
      var t = s / steps, u = 1 - t;
      points.push([
        u * u * u * p0[0] + 3 * u * u * t * p1[0] + 3 * u * t * t * p2[0] + t * t * t * p3[0],
        u * u * u * p0[1] + 3 * u * u * t * p1[1] + 3 * u * t * t * p2[1] + t * t * t * p3[1]
      ]);
    }
    return points;
  }

  /* Formen som en sluten polylinje kring origo, eller en cirkel. */
  function outline(shape, r) {
    switch (shape) {
      case "circle": return { circle: r };
      case "square": { var s = r * 1.62 / 2; return { points: [[-s, -s], [s, -s], [s, s], [-s, s]] }; }
      case "triangle": return { points: polygon(3, r * 1.30, -90) };
      case "diamond": return { points: polygon(4, r * 1.20, -90) };
      case "pentagon": return { points: polygon(5, r * 1.12, -90) };
      case "hexagon": return { points: polygon(6, r * 1.10, 0) };
      case "heptagon": return { points: polygon(7, r * 1.08, -90) };
      case "octagon": return { points: polygon(8, r * 1.07, 22.5) };
      case "star": return { points: star(5, r * 1.25, r * 0.52) };
      case "cross": {
        var a = r * 0.42, b = r * 1.18;
        return { points: [[-a, -b], [a, -b], [a, -a], [b, -a], [b, a], [a, a], [a, b], [-a, b], [-a, a], [-b, a], [-b, -a], [-a, -a]] };
      }
      case "arrow": {
        var k = r * 1.20;
        return { points: [[0, -1], [0.72, -0.08], [0.27, -0.08], [0.27, 1], [-0.27, 1], [-0.27, -0.08], [-0.72, -0.08]].map(function (p) { return [p[0] * k, p[1] * k]; }) };
      }
      case "heart": {
        var h = r * 1.15;
        var pts = [[0, 0.95 * h]];
        pts = pts.concat(bezier([0, 0.95 * h], [-0.62 * h, 0.42 * h], [-h, 0.14 * h], [-h, -0.28 * h], 16));
        pts = pts.concat(arc(-0.5 * h, -0.28 * h, 0.5 * h, Math.PI, 2 * Math.PI, 24).slice(1));
        pts = pts.concat(arc(0.5 * h, -0.28 * h, 0.5 * h, Math.PI, 2 * Math.PI, 24).slice(1));
        pts = pts.concat(bezier([h, -0.28 * h], [h, 0.14 * h], [0.62 * h, 0.42 * h], [0, 0.95 * h], 16));
        return { points: pts };
      }
      case "crescent": {
        var outer = r * 1.06, inner = outer * 0.82, offset = outer * 0.42;
        var cut = (outer * outer - inner * inner + offset * offset) / (2 * offset);
        var height = Math.sqrt(outer * outer - cut * cut);
        var outerAngle = Math.atan2(height, cut), innerAngle = Math.atan2(height, cut - offset);
        return { points: arc(0, 0, outer, outerAngle, 2 * Math.PI - outerAngle).concat(arc(offset, 0, inner, -innerAngle, innerAngle - 2 * Math.PI)) };
      }
      case "trapezoid": {
        var top = r * 0.62, bottom = r * 1.24, hh = r * 0.96;
        return { points: [[-top, -hh], [top, -hh], [bottom, hh], [-bottom, hh]] };
      }
      case "tetroT": return { points: tetromino([[0, 0], [3, 0], [3, 1], [2, 1], [2, 2], [1, 2], [1, 1], [0, 1]], [1.5, 1], r * 0.80) };
      case "tetroL": return { points: tetromino([[0, 0], [1, 0], [1, 2], [2, 2], [2, 3], [0, 3]], [1, 1.5], r * 0.78) };
      case "tetroS": return { points: tetromino([[1, 0], [3, 0], [3, 1], [2, 1], [2, 2], [0, 2], [0, 1], [1, 1]], [1.5, 1], r * 0.80) };
      default: return { circle: r };
    }
  }

  /* De sammansatta figurerna, speglar FigureGeometry.tetromino. */
  function tetromino(cells, center, k) {
    return cells.map(function (p) { return [(p[0] - center[0]) * k, (p[1] - center[1]) * k]; });
  }

  /* Formen placerad i rummet: roterad medurs och flyttad till center. */
  function place(shape, center, r, degrees) {
    var o = outline(shape, r);
    if (o.circle) return { circle: o.circle, cx: center[0], cy: center[1], box: [-o.circle, -o.circle, o.circle, o.circle] };
    var a = degrees * Math.PI / 180, cos = Math.cos(a), sin = Math.sin(a);
    var minX = Infinity, minY = Infinity, maxX = -Infinity, maxY = -Infinity;
    var points = o.points.map(function (p) {
      var x = p[0] * cos - p[1] * sin, y = p[0] * sin + p[1] * cos;
      minX = Math.min(minX, x); maxX = Math.max(maxX, x); minY = Math.min(minY, y); maxY = Math.max(maxY, y);
      return [x + center[0], y + center[1]];
    });
    return { points: points, box: [minX, minY, maxX, maxY] };
  }

  function pathData(figure) {
    if (figure.circle) {
      var r = figure.circle, cx = figure.cx, cy = figure.cy;
      return "M" + f(cx - r) + "," + f(cy) + "a" + f(r) + "," + f(r) + " 0 1,0 " + f(2 * r) + ",0a" + f(r) + "," + f(r) + " 0 1,0 " + f(-2 * r) + ",0Z";
    }
    return "M" + figure.points.map(function (p) { return f(p[0]) + "," + f(p[1]); }).join("L") + "Z";
  }

  function f(n) { return Math.round(n * 100) / 100; }

  /* ---- Ritaren, speglar CellView.swift ------------------------------- */

  var clipCounter = 0;

  /* Speglar FigureGeometry.outlineWidth och patternPitch. */
  function outlineWidth(radius) { return Math.min(1.8, Math.max(1.2, radius * 0.11)); }
  function patternPitch(radius) { return Math.min(5, Math.max(3.6, radius * 0.36)); }

  /* Mönstret utgår från figurens mitt och skalas med radien, som i CellView.paint. */
  function paint(d, fill, center, radius) {
    if (fill === "solid") return '<path d="' + d + '" class="ink"/>';
    var out = '<path d="' + d + '" class="paper"/>';
    if (fill !== "striped" && fill !== "dotted") return out;
    var pitch = patternPitch(radius), reach = radius * 1.4, cx = center[0], cy = center[1];
    var id = "mx-clip-" + (++clipCounter);
    out += '<clipPath id="' + id + '"><path d="' + d + '"/></clipPath><g clip-path="url(#' + id + ')">';
    if (fill === "striped") {
      var step = pitch * 1.25, lines = "";
      for (var o = -Math.ceil(reach * 2); o <= reach * 2; o += step) {
        lines += "M" + f(cx + o - reach) + "," + f(cy - reach) + "L" + f(cx + o + reach) + "," + f(cy + reach);
      }
      out += '<path d="' + lines + '" class="stroke" stroke-width="' + f(step * 0.28) + '"/>';
    } else {
      var dot = pitch * 0.25, steps = Math.ceil(reach / pitch);
      for (var row = -steps; row <= steps; row++) {
        var shift = row % 2 === 0 ? 0 : pitch / 2;
        for (var col = -steps; col <= steps; col++) {
          out += '<circle cx="' + f(cx + col * pitch + shift) + '" cy="' + f(cy + row * pitch) + '" r="' + f(dot) + '" class="ink"/>';
        }
      }
    }
    return out + "</g>";
  }

  function paintPartially(d, box, percent) {
    var out = '<path d="' + d + '" class="paper"/>';
    if (percent <= 0) return out;
    var id = "mx-clip-" + (++clipCounter);
    var height = (box[3] - box[1]) * percent / 100;
    out += '<clipPath id="' + id + '"><path d="' + d + '"/></clipPath>';
    out += '<rect x="' + f(box[0]) + '" y="' + f(box[3] - height) + '" width="' + f(box[2] - box[0]) + '" height="' + f(height) + '" class="ink" clip-path="url(#' + id + ')"/>';
    return out;
  }

  /* Symbolen i behållaren: bana och om den fylls, speglar FigureGeometry.glyphPath. */
  function glyph(kind, cx, cy, r) {
    switch (kind) {
      case "dot": return '<circle cx="' + cx + '" cy="' + cy + '" r="' + f(r * 0.8) + '" class="ink"/>';
      case "ring": return '<circle cx="' + cx + '" cy="' + cy + '" r="' + f(r * 0.85) + '" class="stroke" stroke-width="2"/>';
      case "plus": return '<path d="M' + f(cx - r) + "," + cy + "L" + f(cx + r) + "," + cy + "M" + cx + "," + f(cy - r) + "L" + cx + "," + f(cy + r) + '" class="stroke" stroke-width="2" stroke-linecap="round"/>';
      case "diamond": return '<path d="M' + polygon(4, r * 1.05, -90).map(function (p) { return f(p[0] + cx) + "," + f(p[1] + cy); }).join("L") + 'Z" class="ink"/>';
      case "triangle": return '<path d="M' + polygon(3, r * 1.1, -90).map(function (p) { return f(p[0] + cx) + "," + f(p[1] + cy); }).join("L") + 'Z" class="ink"/>';
      default: return "";
    }
  }

  /* Tecknet på en plats i raden, speglar FigureGeometry.tokenPath. */
  function token(kind, cx, cy, r) {
    function pts(list) { return list.map(function (p) { return f(p[0] + cx) + "," + f(p[1] + cy); }).join("L"); }
    switch (kind) {
      case "diamond": return '<path d="M' + pts(polygon(4, r * 1.05, -90)) + 'Z" class="ink"/>';
      case "star": return '<path d="M' + pts(star(5, r * 1.15, r * 0.5)) + 'Z" class="ink"/>';
      case "square": return '<rect x="' + f(cx - r * 0.8) + '" y="' + f(cy - r * 0.8) + '" width="' + f(r * 1.6) + '" height="' + f(r * 1.6) + '" class="stroke" stroke-width="2" stroke-linejoin="round"/>';
      case "circle": return '<circle cx="' + cx + '" cy="' + cy + '" r="' + f(r * 0.85) + '" class="stroke" stroke-width="2"/>';
      case "flagLeft":
      case "flagRight":
        var dir = kind === "flagLeft" ? -1 : 1;
        return '<path d="M' + cx + "," + f(cy - r) + "L" + cx + "," + f(cy + r) + "M" + cx + "," + f(cy - r) + "L" + f(cx + dir * r * 0.9) + "," + f(cy - r) + '" class="stroke" stroke-width="2" stroke-linecap="round"/>';
      default: return "";
    }
  }

  /* Raden med tre platser, speglar CellView.drawRow. */
  function renderRow(cell) {
    var vertical = cell.orientation === "vertical";
    var centers = vertical ? [[50, 50 - rowOffset], [50, 50], [50, 50 + rowOffset]] : [[50 - rowOffset, 50], [50, 50], [50 + rowOffset, 50]];
    return token(cell.slot1, centers[0][0], centers[0][1], tokenRadius)
      + token(cell.slot2, centers[1][0], centers[1][1], tokenRadius)
      + token(cell.slot3, centers[2][0], centers[2][1], tokenRadius);
  }

  /* Korset, speglar CellView.drawCross. */
  function renderCross(cell) {
    var tilt = cell.tilt || 0, d = "";
    [45, 135].forEach(function (degrees) {
      var a = (degrees + tilt) * Math.PI / 180, dx = crossArm * Math.cos(a), dy = crossArm * Math.sin(a);
      d += "M" + f(50 - dx) + "," + f(50 - dy) + "L" + f(50 + dx) + "," + f(50 + dy);
    });
    var out = '<path d="' + d + '" class="stroke" stroke-width="1.8" stroke-linecap="round"/>';
    for (var i = 0; i < 4; i++) {
      var angle = (-90 + 90 * i + tilt) * Math.PI / 180;
      out += token(cell.cross[i], 50 + crossFieldOffset * Math.cos(angle), 50 + crossFieldOffset * Math.sin(angle), crossTokenRadius);
    }
    return out;
  }

  /* Utan storlek ritas ringen i full radie, som i CellView.ringRadius. */
  function ringScale(cell) { return cell.size ? ringRadius * ringScale_[Math.max(0, Math.min(4, cell.size - 1))] : ringRadius; }

  /* Sektorhjulet, speglar CellView.drawWheel. */
  function renderWheel(cell) {
    var r = ringScale(cell), half = 22.5 * Math.PI / 180, out = "";
    out += '<circle cx="50" cy="50" r="' + f(r) + '" class="paper"/>';
    var spokes = "", filled = "";
    for (var i = 0; i < 8; i++) {
      var a = ringAngle(i);
      spokes += "M50,50L" + f(50 + r * Math.cos(a - half)) + "," + f(50 + r * Math.sin(a - half));
      if (cell.sectors & (1 << i)) {
        filled += "M50,50L" + f(50 + r * Math.cos(a - half)) + "," + f(50 + r * Math.sin(a - half)) +
          "A" + f(r) + "," + f(r) + " 0 0,1 " + f(50 + r * Math.cos(a + half)) + "," + f(50 + r * Math.sin(a + half)) + "Z";
      }
    }
    out += '<path d="' + filled + '" class="ink"/>';
    out += '<path d="' + spokes + '" class="stroke" stroke-width="1.2"/>';
    out += '<circle cx="50" cy="50" r="' + f(r) + '" class="stroke" stroke-width="' + f(outlineWidth(r)) + '"/>';
    return out;
  }

  /* Pilarna, speglar CellView.drawSpokes. */
  function renderSpokes(cell) {
    var r = ringScale(cell), d = "";
    for (var i = 0; i < 8; i++) {
      if (!(cell.spokes & (1 << i))) continue;
      var a = ringAngle(i), tx = 50 + r * Math.cos(a), ty = 50 + r * Math.sin(a);
      d += "M50,50L" + f(tx) + "," + f(ty);
      for (var s = -1; s <= 1; s += 2) {
        var back = a + Math.PI + s * 0.55;
        d += "M" + f(tx) + "," + f(ty) + "L" + f(tx + 8 * Math.cos(back)) + "," + f(ty + 8 * Math.sin(back));
      }
    }
    return '<path d="' + d + '" class="stroke" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"/>' +
      '<circle cx="50" cy="50" r="2.4" class="ink"/>';
  }

  /* Behållaren, speglar CellView.drawContainer. */
  function renderContainer(cell) {
    var vertical = cell.orientation === "vertical";
    var w = vertical ? containerWidth : containerLength, h = vertical ? containerLength : containerWidth;
    var out = '<rect x="' + f(50 - w / 2) + '" y="' + f(50 - h / 2) + '" width="' + w + '" height="' + h + '" rx="2" class="paper"/>';
    out += '<rect x="' + f(50 - w / 2) + '" y="' + f(50 - h / 2) + '" width="' + w + '" height="' + h + '" rx="2" class="stroke" stroke-width="1.8"/>';
    var centers = vertical ? [[50, 50 - glyphOffset], [50, 50 + glyphOffset]] : [[50 - glyphOffset, 50], [50 + glyphOffset, 50]];
    out += glyph(cell.glyphA, centers[0][0], centers[0][1], glyphRadius);
    out += glyph(cell.glyphB, centers[1][0], centers[1][1], glyphRadius);
    return out;
  }

  /* Delningslinjen med prickar, speglar CellView.drawDivider. */
  function renderDivider(cell) {
    var a = cell.divider * Math.PI / 180, tx = Math.cos(a), ty = Math.sin(a), nx = Math.sin(a), ny = -Math.cos(a);
    var out = '<path d="M' + f(50 - tx * dividerHalfLength) + "," + f(50 - ty * dividerHalfLength) + "L" + f(50 + tx * dividerHalfLength) + "," + f(50 + ty * dividerHalfLength) + '" class="stroke" stroke-width="1.8" stroke-linecap="round"/>';
    var sides = [["countA", 1], ["countB", -1]];
    for (var s = 0; s < sides.length; s++) {
      var n = cell[sides[s][0]];
      if (typeof n !== "number") continue;
      var offset = dividerOffset * sides[s][1], along = dividerSpacing[Math.max(0, Math.min(4, n))];
      for (var i = 0; i < along.length; i++) {
        out += '<circle cx="' + f(50 + nx * offset + tx * along[i]) + '" cy="' + f(50 + ny * offset + ty * along[i]) + '" r="' + dividerDotRadius + '" class="ink"/>';
      }
    }
    return out;
  }

  /* Banan med pricken i ena änden, speglar CellView.drawPath. */
  function renderPath(cell) {
    var points = pathPoints(cell.pathShape, (cell.pathTurn || 0) / 90);
    var d = "M" + points.map(function (p) { return f(50 + p[0] * pathStep) + "," + f(50 + p[1] * pathStep); }).join("L");
    var mark = cell.endMark === 1 ? points[points.length - 1] : points[0];
    return '<path d="' + d + '" class="stroke" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round"/>' +
      '<circle cx="' + f(50 + mark[0] * pathStep) + '" cy="' + f(50 + mark[1] * pathStep) + '" r="' + pathDotRadius + '" class="ink"/>';
  }

  function renderCell(cell) {
    var out = '<svg viewBox="0 0 100 100" aria-hidden="true">';
    if (cell.lines) {
      var d = "";
      for (var i = 0; i < segments.length; i++) {
        if (cell.lines & (1 << i)) {
          d += "M" + segments[i][0].join(",") + "L" + segments[i][1].join(",");
        }
      }
      out += '<path d="' + d + '" class="stroke" stroke-width="1.8" stroke-linecap="round"/>';
    }
    if (cell.shape) {
      var count = cell.count || 1;
      var sizeLevel = cell.size || 3;
      var degrees = cell.rotation || 0;
      var fill = cell.fill || "empty";
      var radius = (baseRadius[count] || 12) * sizeScale[Math.max(0, Math.min(4, sizeLevel - 1))];
      if (typeof cell.placement === "number") {
        /* Figuren står på en plats i rastret: liten och ensam. */
        var spot = gridPlaces[Math.max(0, Math.min(8, cell.placement))];
        var small = gridRadius * sizeScale[Math.max(0, Math.min(4, sizeLevel - 1))];
        var placed = place(cell.shape, spot, small, degrees);
        var dp = pathData(placed);
        out += paint(dp, fill, spot, small);
        out += '<path d="' + dp + '" class="stroke" stroke-width="' + f(outlineWidth(small)) + '" stroke-linejoin="round"/>';
        if (typeof cell.position === "number") {
          var pp = slots[cell.position];
          out += '<circle cx="' + pp[0] + '" cy="' + pp[1] + '" r="4.2" class="ink"/>';
        }
        return out + "</svg>";
      }
      var room = clearance(count);
      if (room !== null) {
        var probe = place(cell.shape, [0, 0], radius, degrees).box;
        var extent = Math.max(probe[2] - probe[0], probe[3] - probe[1]) / 2;
        if (extent > room) radius *= room / extent;
      }
      var centers = layout[count] || [[50, 50]];
      for (var c = 0; c < centers.length; c++) {
        var figure = place(cell.shape, centers[c], radius, degrees);
        var d2 = pathData(figure);
        var box = [figure.box[0] + centers[c][0], figure.box[1] + centers[c][1], figure.box[2] + centers[c][0], figure.box[3] + centers[c][1]];
        if (typeof cell.fillRatio === "number") out += paintPartially(d2, box, cell.fillRatio);
        else out += paint(d2, fill, centers[c], radius);
        out += '<path d="' + d2 + '" class="stroke" stroke-width="' + f(outlineWidth(radius)) + '" stroke-linejoin="round"/>';
        if (cell.innerShape) {
          var innerRadius = radius * 0.44;
          var inner = place(cell.innerShape, centers[c], innerRadius, 0);
          var d3 = pathData(inner);
          out += paint(d3, cell.innerFill || "solid", centers[c], innerRadius);
          out += '<path d="' + d3 + '" class="stroke" stroke-width="' + f(outlineWidth(innerRadius)) + '" stroke-linejoin="round"/>';
        }
      }
    }
    if (typeof cell.sectors === "number") out += renderWheel(cell);
    if (typeof cell.spokes === "number") out += renderSpokes(cell);
    if (cell.glyphA && cell.glyphB) out += renderContainer(cell);
    if (cell.slot1) out += renderRow(cell);
    if (cell.cross) out += renderCross(cell);
    if (typeof cell.divider === "number") out += renderDivider(cell);
    if (cell.pathShape) out += renderPath(cell);
    if (typeof cell.position === "number") {
      var p = slots[cell.position];
      out += '<circle cx="' + p[0] + '" cy="' + p[1] + '" r="4.2" class="ink"/>';
    }
    return out + "</svg>";
  }

  /* Hålet i matrisen: skraffering och ett frågetecken, så att det syns utan färg. */
  function renderMissing() {
    var d = "";
    for (var x = -100; x < 100; x += 9) d += "M" + x + ",100L" + (x + 100) + ",0";
    return '<svg viewBox="0 0 100 100" aria-hidden="true"><path d="' + d + '" class="stroke" stroke-width="1" opacity="0.10"/>' +
      '<text x="50" y="50" text-anchor="middle" dominant-baseline="central" font-size="30" font-weight="500" fill="currentColor" opacity="0.45" font-family="inherit">?</text></svg>';
  }

  /* Stilarna ritaren använder. Ett defs-block per dokument räcker. */
  function installDefs() {
    if (document.getElementById("mx-defs")) return;
    var svg = document.createElementNS("http://www.w3.org/2000/svg", "svg");
    svg.setAttribute("id", "mx-defs");
    svg.setAttribute("width", "0"); svg.setAttribute("height", "0");
    svg.style.position = "absolute"; svg.style.width = "0"; svg.style.height = "0"; svg.style.overflow = "hidden";
    svg.setAttribute("aria-hidden", "true");
    svg.innerHTML =
      '<defs>' +
      '</defs>';
    document.body.insertBefore(svg, document.body.firstChild);
    /* Webbappen (app.matristest.se) tillåter inga inbäddade stilar; där
       står reglerna i app.css och sidan säger det med data-mx-css. */
    if (document.documentElement.hasAttribute("data-mx-css")) return;
    var style = document.createElement("style");
    style.textContent = ".paper{fill:var(--card)}.ink{fill:currentColor}.stroke{fill:none;stroke:currentColor}";
    document.head.appendChild(style);
  }

  /* ---- Testet ----------------------------------------------------------
     Fem frågor utan facit emellan, sedan ett resultat med vägen till appen
     (Petters beslut 2026-11-15). Facit finns kvar, hopfällt under
     resultatet. Modulen är byggd för att rymmas på skärmen: måtten står i
     site.css under .sample. */

  var texts = {
    sv: {
      task: "Fråga {n} av {total}",
      prompt: "Vilken figur passar i den tomma rutan?",
      optionLabel: "Alternativ {letter}",
      progressLabel: "Fråga {n} av {total}",
      resultLabel: "Ditt resultat",
      score: "{correct} av {total} rätt",
      pitchTitle: "Träna i appen och gå upp två nivåer.",
      pitchBody: "Det visar vår data: så mycket höjer sig användarna i snitt mellan sitt första och sitt senaste test. Facit förklarar varje regel du missar.",
      getApp: "Hämta i App Store",
      continueOn: "Fortsätt träna på",
      tryApp: "Testa appen",
      note: "Fem uppgifter gratis. Engångsköp, ingen prenumeration.",
      review: "Visa facit",
      right: "Rätt", wrongAnswer: "Fel, rätt svar är {letter}",
      restart: "Gör om testet",
      trainTitle: "Träna vidare och gå upp två nivåer.",
      timeLeft: "Tid kvar på frågan",
      timeUp: "Tiden tog slut",
      trainApp: "Träna i appen",
      trainWeb: "Träna direkt på webben",
      startLabel: "Gratis logiktest",
      startTitle: "{total} uppgifter, en minut per uppgift",
      startRule1: "Uppgifterna blir svårare för varje fråga, från nivå 1 till 10.",
      startAdaptive: "Svårigheten följer dina svar: rätt ger en svårare uppgift, fel en lättare. Du börjar på nivå {start}.",
      levelLabel: "Din nivå",
      level: "Nivå {level}",
      levelScore: "{correct} av {total} rätt",
      wrongShort: "Fel",
      lockedTitle: "Se facit för alla tio frågor",
      lockedBody: "Facit för fråga {from}–{to} finns när du tränar vidare, på webben och i appen. Där förklarar facit regeln i varje uppgift du missar.",
      startRule2: "Välj ett alternativ och tryck på Nästa. Du kan byta alternativ tills du går vidare, men inte gå tillbaka.",
      startRule3: "Tar tiden slut räknas alternativet du valt, eller frågan som fel om du inte valt något.",
      startRule4: "Du gör testet en gång. Klockan går vidare även om du laddar om sidan.",
      startButton: "Starta testet",
      next: "Nästa",
      finish: "Avsluta testet",
      loadError: "Uppgifterna kunde inte läsas in."
    },
    en: {
      task: "Question {n} of {total}",
      prompt: "Which figure fits the empty cell?",
      optionLabel: "Option {letter}",
      progressLabel: "Question {n} of {total}",
      resultLabel: "Your result",
      score: "{correct} of {total} correct",
      pitchTitle: "Practise in the app and move up two levels.",
      pitchBody: "That is what our data shows: the average user rises that much between their first and their latest test. The answers explain every rule you miss.",
      getApp: "Get it on the App Store",
      continueOn: "Keep practising on",
      tryApp: "Try the app",
      note: "Five tasks free. One-time purchase, no subscription.",
      review: "Show the answers",
      right: "Correct", wrongAnswer: "Wrong, the correct answer is {letter}",
      restart: "Take the test again",
      trainTitle: "Keep practising and move up two levels.",
      timeLeft: "Time left on this question",
      timeUp: "Time ran out",
      trainApp: "Practise in the app",
      trainWeb: "Practise on the web",
      startLabel: "Free logic test",
      startTitle: "{total} questions, one minute each",
      startRule1: "The questions get harder each time, from level 1 to 10.",
      startAdaptive: "The difficulty follows your answers: a right answer gives a harder question, a wrong one an easier one. You start at level {start}.",
      levelLabel: "Your level",
      level: "Level {level}",
      levelScore: "{correct} of {total} correct",
      wrongShort: "Wrong",
      lockedTitle: "See the answers to all ten questions",
      lockedBody: "The answers to questions {from}–{to} are there when you keep practising, on the web and in the app. There the answers explain the rule in every task you miss.",
      startRule2: "Choose an option and press Next. You can change your choice until you move on, but you cannot go back.",
      startRule3: "If time runs out, the option you chose counts, or the question counts as wrong if you chose nothing.",
      startRule4: "You take the test once. The clock keeps running if you reload the page.",
      startButton: "Start the test",
      next: "Next",
      finish: "Finish the test",
      loadError: "The tasks could not be loaded."
    },
    de: {
      task: "Frage {n} von {total}",
      prompt: "Welche Figur passt in das leere Feld?",
      optionLabel: "Option {letter}",
      progressLabel: "Frage {n} von {total}",
      resultLabel: "Dein Ergebnis",
      score: "{correct} von {total} richtig",
      pitchTitle: "Übe in der App und steigere dich um zwei Niveaus.",
      pitchBody: "Das zeigen unsere Daten: So stark steigern sich Nutzer im Schnitt zwischen ihrem ersten und ihrem letzten Test. Die Lösungen erklären jede Regel, die dir entgeht.",
      getApp: "Im App Store laden",
      continueOn: "Weiter üben auf",
      tryApp: "Teste die App",
      note: "Fünf Aufgaben kostenlos. Einmalkauf, kein Abo.",
      review: "Lösungen anzeigen",
      right: "Richtig",
      wrongAnswer: "Falsch, die richtige Antwort ist {letter}",
      restart: "Test wiederholen",
      trainTitle: "Trainiere weiter und steige zwei Stufen auf.",
      timeLeft: "Verbleibende Zeit für diese Frage",
      timeUp: "Die Zeit ist abgelaufen",
      trainApp: "In der App trainieren",
      trainWeb: "Direkt im Web trainieren",
      startLabel: "Kostenloser Logiktest",
      startTitle: "{total} Aufgaben, eine Minute pro Aufgabe",
      startRule1: "Die Aufgaben werden mit jeder Frage schwerer, von Stufe 1 bis 10.",
      startAdaptive: "Die Schwierigkeit folgt deinen Antworten: Eine richtige Antwort bringt eine schwerere Aufgabe, eine falsche eine leichtere. Du beginnst auf Stufe {start}.",
      levelLabel: "Deine Stufe",
      level: "Stufe {level}",
      levelScore: "{correct} von {total} richtig",
      wrongShort: "Falsch",
      lockedTitle: "Lösungen zu allen zehn Fragen",
      lockedBody: "Die Lösungen zu den Fragen {from}–{to} gibt es, wenn du weiter trainierst, im Web und in der App. Dort erklärt die Lösung die Regel in jeder Aufgabe, die du verpasst.",
      startRule2: "Wähle eine Antwort und tippe auf Weiter. Du kannst deine Wahl ändern, bis du weitergehst, aber nicht zurückgehen.",
      startRule3: "Läuft die Zeit ab, zählt die gewählte Antwort, oder die Frage zählt als falsch, wenn du nichts gewählt hast.",
      startRule4: "Du machst den Test einmal. Die Uhr läuft weiter, auch wenn du die Seite neu lädst.",
      startButton: "Test starten",
      next: "Weiter",
      finish: "Test beenden",
      loadError: "Die Aufgaben konnten nicht geladen werden."
    },
    nb: {
      task: "Spørsmål {n} av {total}",
      prompt: "Hvilken figur passer i den tomme ruten?",
      optionLabel: "Alternativ {letter}",
      progressLabel: "Spørsmål {n} av {total}",
      resultLabel: "Resultatet ditt",
      score: "{correct} av {total} riktige",
      pitchTitle: "Tren i appen og gå opp to nivåer.",
      pitchBody: "Det viser dataene våre: Så mye løfter brukerne seg i snitt fra sin første til sin siste test. Fasiten forklarer hver regel du går glipp av.",
      getApp: "Last ned fra App Store",
      continueOn: "Fortsett å trene på",
      tryApp: "Test appen",
      note: "Fem oppgaver gratis. Engangskjøp, ikke abonnement.",
      review: "Vis fasit",
      right: "Riktig",
      wrongAnswer: "Feil, riktig svar er {letter}",
      restart: "Ta testen på nytt",
      trainTitle: "Tren videre og gå opp to nivåer.",
      timeLeft: "Tid igjen på spørsmålet",
      timeUp: "Tiden gikk ut",
      trainApp: "Tren i appen",
      trainWeb: "Tren direkte på nettet",
      startLabel: "Gratis logikktest",
      startTitle: "{total} oppgaver, ett minutt per oppgave",
      startRule1: "Oppgavene blir vanskeligere for hvert spørsmål, fra nivå 1 til 10.",
      startAdaptive: "Vanskelighetsgraden følger svarene dine: riktig svar gir en vanskeligere oppgave, feil en lettere. Du starter på nivå {start}.",
      levelLabel: "Ditt nivå",
      level: "Nivå {level}",
      levelScore: "{correct} av {total} riktige",
      wrongShort: "Feil",
      lockedTitle: "Se fasit for alle ti spørsmålene",
      lockedBody: "Fasit for spørsmål {from}–{to} får du når du trener videre, på nettet og i appen. Der forklarer fasiten regelen i hver oppgave du bommer på.",
      startRule2: "Velg et alternativ og trykk Neste. Du kan bytte alternativ til du går videre, men ikke gå tilbake.",
      startRule3: "Går tiden ut, teller alternativet du har valgt, eller spørsmålet regnes som feil hvis du ikke har valgt noe.",
      startRule4: "Du tar testen én gang. Klokken går videre selv om du laster inn siden på nytt.",
      startButton: "Start testen",
      next: "Neste",
      finish: "Avslutt testen",
      loadError: "Oppgavene kunne ikke lastes inn."
    },
    da: {
      task: "Spørgsmål {n} af {total}",
      prompt: "Hvilken figur passer i det tomme felt?",
      optionLabel: "Mulighed {letter}",
      progressLabel: "Spørgsmål {n} af {total}",
      resultLabel: "Dit resultat",
      score: "{correct} af {total} rigtige",
      pitchTitle: "Træn i appen, og gå to niveauer op.",
      pitchBody: "Det viser vores data: så meget stiger brugerne i snit fra deres første til deres seneste test. Facit forklarer hver regel, du misser.",
      getApp: "Hent i App Store",
      continueOn: "Fortsæt med at træne på",
      tryApp: "Prøv appen",
      note: "Fem opgaver gratis. Engangskøb, intet abonnement.",
      review: "Vis facit",
      right: "Rigtigt",
      wrongAnswer: "Forkert, det rigtige svar er {letter}",
      restart: "Tag testen igen",
      trainTitle: "Træn videre og gå to niveauer op.",
      timeLeft: "Tid tilbage på spørgsmålet",
      timeUp: "Tiden løb ud",
      trainApp: "Træn i appen",
      trainWeb: "Træn direkte på nettet",
      startLabel: "Gratis logiktest",
      startTitle: "{total} opgaver, et minut pr. opgave",
      startRule1: "Opgaverne bliver sværere for hvert spørgsmål, fra niveau 1 til 10.",
      startAdaptive: "Sværhedsgraden følger dine svar: et rigtigt svar giver en sværere opgave, et forkert en lettere. Du starter på niveau {start}.",
      levelLabel: "Dit niveau",
      level: "Niveau {level}",
      levelScore: "{correct} af {total} rigtige",
      wrongShort: "Forkert",
      lockedTitle: "Se facit for alle ti spørgsmål",
      lockedBody: "Facit for spørgsmål {from}–{to} får du, når du træner videre, på nettet og i appen. Der forklarer facit reglen i hver opgave, du misser.",
      startRule2: "Vælg et svar og tryk på Næste. Du kan skifte svar, indtil du går videre, men ikke gå tilbage.",
      startRule3: "Løber tiden ud, tæller det svar, du har valgt, eller spørgsmålet tæller som forkert, hvis du ikke har valgt noget.",
      startRule4: "Du tager testen én gang. Uret går videre, også hvis du genindlæser siden.",
      startButton: "Start testen",
      next: "Næste",
      finish: "Afslut testen",
      loadError: "Opgaverne kunne ikke indlæses."
    },
    nl: {
      task: "Vraag {n} van {total}",
      prompt: "Welke figuur past in het lege vak?",
      optionLabel: "Optie {letter}",
      progressLabel: "Vraag {n} van {total}",
      resultLabel: "Je resultaat",
      score: "{correct} van {total} goed",
      pitchTitle: "Oefen in de app en ga twee niveaus omhoog.",
      pitchBody: "Dat laten onze gegevens zien: zoveel stijgen gebruikers gemiddeld tussen hun eerste en hun laatste test. De uitleg verklaart elke regel die je mist.",
      getApp: "Download in de App Store",
      continueOn: "Blijf oefenen op",
      tryApp: "Probeer de app",
      note: "Vijf opgaven gratis. Eenmalige aankoop, geen abonnement.",
      review: "Toon de antwoorden",
      right: "Goed",
      wrongAnswer: "Fout, het juiste antwoord is {letter}",
      restart: "Doe de test opnieuw",
      trainTitle: "Oefen verder en ga twee niveaus omhoog.",
      timeLeft: "Resterende tijd voor deze vraag",
      timeUp: "De tijd is om",
      trainApp: "Oefen in de app",
      trainWeb: "Oefen direct op het web",
      startLabel: "Gratis logische test",
      startTitle: "{total} opgaven, één minuut per opgave",
      startRule1: "De opgaven worden bij elke vraag moeilijker, van niveau 1 tot 10.",
      startAdaptive: "De moeilijkheid volgt je antwoorden: een goed antwoord geeft een moeilijkere opgave, een fout antwoord een makkelijkere. Je begint op niveau {start}.",
      levelLabel: "Jouw niveau",
      level: "Niveau {level}",
      levelScore: "{correct} van {total} goed",
      wrongShort: "Fout",
      lockedTitle: "Bekijk de antwoorden op alle tien vragen",
      lockedBody: "De antwoorden op vraag {from}–{to} krijg je als je verder oefent, op het web en in de app. Daar legt de uitleg de regel uit in elke opgave die je mist.",
      startRule2: "Kies een antwoord en tik op Volgende. Je kunt je keuze wijzigen tot je verdergaat, maar niet teruggaan.",
      startRule3: "Is de tijd om, dan telt het antwoord dat je hebt gekozen, of de vraag telt als fout als je niets hebt gekozen.",
      startRule4: "Je doet de test één keer. De klok loopt door, ook als je de pagina opnieuw laadt.",
      startButton: "Start de test",
      next: "Volgende",
      finish: "Test afronden",
      loadError: "De opgaven konden niet worden geladen."
    },
    fr: {
      task: "Question {n} sur {total}",
      prompt: "Quelle figure va dans la case vide ?",
      optionLabel: "Option {letter}",
      progressLabel: "Question {n} sur {total}",
      resultLabel: "Votre résultat",
      score: "{correct} sur {total} justes",
      pitchTitle: "Entraînez-vous dans l'app et gagnez deux niveaux.",
      pitchBody: "C'est ce que montrent nos données : c'est la progression moyenne des utilisateurs entre leur premier et leur dernier test. Les corrections expliquent chaque règle qui vous échappe.",
      getApp: "Télécharger dans l'App Store",
      continueOn: "Continuez à vous entraîner sur",
      tryApp: "Essayez l’appli",
      note: "Cinq exercices gratuits. Achat unique, sans abonnement.",
      review: "Voir les corrections",
      right: "Juste",
      wrongAnswer: "Faux, la bonne réponse est {letter}",
      restart: "Refaire le test",
      trainTitle: "Continuez à vous entraîner et gagnez deux niveaux.",
      timeLeft: "Temps restant pour cette question",
      timeUp: "Le temps est écoulé",
      trainApp: "S’entraîner dans l’app",
      trainWeb: "S’entraîner sur le web",
      startLabel: "Test de logique gratuit",
      startTitle: "{total} exercices, une minute par exercice",
      startRule1: "Les exercices deviennent plus difficiles à chaque question, du niveau 1 au niveau 10.",
      startAdaptive: "La difficulté suit vos réponses : une bonne réponse donne un exercice plus difficile, une erreur un exercice plus facile. Vous commencez au niveau {start}.",
      levelLabel: "Votre niveau",
      level: "Niveau {level}",
      levelScore: "{correct} sur {total} correctes",
      wrongShort: "Incorrect",
      lockedTitle: "Voir les réponses aux dix questions",
      lockedBody: "Les réponses aux questions {from} à {to} sont disponibles quand vous continuez à vous entraîner, sur le web et dans l’app. Elles y expliquent la règle de chaque exercice manqué.",
      startRule2: "Choisissez une réponse et appuyez sur Suivant. Vous pouvez changer de réponse tant que vous n’avez pas validé, mais pas revenir en arrière.",
      startRule3: "Si le temps est écoulé, la réponse choisie compte, ou la question compte comme fausse si vous n’avez rien choisi.",
      startRule4: "Vous passez le test une seule fois. Le chrono continue même si vous rechargez la page.",
      startButton: "Commencer le test",
      next: "Suivant",
      finish: "Terminer le test",
      loadError: "Les exercices n'ont pas pu être chargés."
    },
    es: {
      task: "Pregunta {n} de {total}",
      prompt: "¿Qué figura encaja en la celda vacía?",
      optionLabel: "Opción {letter}",
      progressLabel: "Pregunta {n} de {total}",
      resultLabel: "Tu resultado",
      score: "{correct} de {total} correctas",
      pitchTitle: "Practica en la app y sube dos niveles.",
      pitchBody: "Es lo que muestran nuestros datos: eso es lo que sube de media un usuario entre su primer test y el último. Las explicaciones aclaran cada regla que se te escapa.",
      getApp: "Descargar en el App Store",
      continueOn: "Sigue practicando en",
      tryApp: "Prueba la app",
      note: "Cinco ejercicios gratis. Pago único, sin suscripción.",
      review: "Ver las respuestas",
      right: "Correcto",
      wrongAnswer: "Incorrecto, la respuesta correcta es la {letter}",
      restart: "Repetir el test",
      trainTitle: "Sigue practicando y sube dos niveles.",
      timeLeft: "Tiempo restante para esta pregunta",
      timeUp: "Se acabó el tiempo",
      trainApp: "Practica en la app",
      trainWeb: "Practica en la web",
      startLabel: "Test de lógica gratis",
      startTitle: "{total} ejercicios, un minuto por ejercicio",
      startRule1: "Los ejercicios son más difíciles con cada pregunta, del nivel 1 al 10.",
      startAdaptive: "La dificultad sigue tus respuestas: una respuesta correcta da un ejercicio más difícil y una incorrecta uno más fácil. Empiezas en el nivel {start}.",
      levelLabel: "Tu nivel",
      level: "Nivel {level}",
      levelScore: "{correct} de {total} correctas",
      wrongShort: "Incorrecto",
      lockedTitle: "Ver las respuestas de las diez preguntas",
      lockedBody: "Las respuestas de las preguntas {from}–{to} están disponibles cuando sigues practicando, en la web y en la app. Allí la explicación aclara la regla de cada ejercicio que fallas.",
      startRule2: "Elige una opción y pulsa Siguiente. Puedes cambiar de opción hasta que avances, pero no volver atrás.",
      startRule3: "Si se acaba el tiempo, cuenta la opción que elegiste, o la pregunta cuenta como incorrecta si no elegiste ninguna.",
      startRule4: "Haces el test una sola vez. El reloj sigue corriendo aunque recargues la página.",
      startButton: "Empezar el test",
      next: "Siguiente",
      finish: "Terminar el test",
      loadError: "No se pudieron cargar los ejercicios."
    },
    fi: {
      task: "Kysymys {n}/{total}",
      prompt: "Mikä kuvio sopii tyhjään ruutuun?",
      optionLabel: "Vaihtoehto {letter}",
      progressLabel: "Kysymys {n}/{total}",
      resultLabel: "Tuloksesi",
      score: "{correct}/{total} oikein",
      pitchTitle: "Harjoittele sovelluksessa ja nouse kaksi tasoa.",
      pitchBody: "Näin kertoo datamme: sen verran käyttäjät nousevat keskimäärin ensimmäisestä testistään viimeisimpään. Ratkaisut selittävät jokaisen säännön, joka jää huomaamatta.",
      getApp: "Lataa App Storesta",
      continueOn: "Jatka harjoittelua",
      tryApp: "Kokeile sovellusta",
      note: "Viisi tehtävää ilmaiseksi. Kertaostos, ei tilausta.",
      review: "Näytä ratkaisut",
      right: "Oikein",
      wrongAnswer: "Väärin, oikea vastaus on {letter}",
      restart: "Tee testi uudelleen",
      trainTitle: "Jatka harjoittelua ja nouse kaksi tasoa.",
      timeLeft: "Aikaa jäljellä tähän kysymykseen",
      timeUp: "Aika loppui",
      trainApp: "Harjoittele sovelluksessa",
      trainWeb: "Harjoittele verkossa",
      startLabel: "Ilmainen logiikkatesti",
      startTitle: "{total} tehtävää, minuutti per tehtävä",
      startRule1: "Tehtävät vaikeutuvat jokaisella kysymyksellä tasolta 1 tasolle 10.",
      startAdaptive: "Vaikeus seuraa vastauksiasi: oikea vastaus tuo vaikeamman tehtävän, väärä helpomman. Aloitat tasolta {start}.",
      levelLabel: "Tasosi",
      level: "Taso {level}",
      levelScore: "{correct}/{total} oikein",
      wrongShort: "Väärin",
      lockedTitle: "Näe kaikkien kymmenen kysymyksen ratkaisut",
      lockedBody: "Kysymysten {from}–{to} ratkaisut saat, kun jatkat harjoittelua verkossa ja sovelluksessa. Siellä ratkaisu selittää säännön jokaisessa tehtävässä, johon vastaat väärin.",
      startRule2: "Valitse vaihtoehto ja paina Seuraava. Voit vaihtaa valintaa, kunnes siirryt eteenpäin, mutta et voi palata takaisin.",
      startRule3: "Jos aika loppuu, valitsemasi vaihtoehto lasketaan, tai kysymys lasketaan vääräksi, jos et valinnut mitään.",
      startRule4: "Teet testin kerran. Kello jatkaa käyntiään, vaikka lataisit sivun uudelleen.",
      startButton: "Aloita testi",
      next: "Seuraava",
      finish: "Lopeta testi",
      loadError: "Tehtäviä ei voitu ladata."
    },
    pl: {
      task: "Pytanie {n} z {total}",
      prompt: "Która figura pasuje do pustej komórki?",
      optionLabel: "Odpowiedź {letter}",
      progressLabel: "Pytanie {n} z {total}",
      resultLabel: "Twój wynik",
      score: "Poprawne: {correct} z {total}",
      pitchTitle: "Ćwicz w aplikacji i wejdź dwa poziomy wyżej.",
      pitchBody: "Tak pokazują nasze dane: średnio o tyle rośnie poziom użytkowników między pierwszym a ostatnim testem. Odpowiedzi wyjaśniają każdą regułę, którą przeoczysz.",
      getApp: "Pobierz w App Store",
      continueOn: "Ćwicz dalej w",
      tryApp: "Wypróbuj aplikację",
      note: "Pięć zadań za darmo. Jednorazowy zakup, bez subskrypcji.",
      review: "Pokaż odpowiedzi",
      right: "Dobrze",
      wrongAnswer: "Źle, poprawna odpowiedź to {letter}",
      restart: "Zrób test jeszcze raz",
      trainTitle: "Ćwicz dalej i wejdź dwa poziomy wyżej.",
      timeLeft: "Pozostały czas na to pytanie",
      timeUp: "Czas minął",
      trainApp: "Ćwicz w aplikacji",
      trainWeb: "Ćwicz w przeglądarce",
      startLabel: "Darmowy test logiczny",
      startTitle: "{total} zadań, minuta na zadanie",
      startRule1: "Zadania są coraz trudniejsze z każdym pytaniem, od poziomu 1 do 10.",
      startAdaptive: "Trudność zależy od twoich odpowiedzi: dobra odpowiedź daje trudniejsze zadanie, zła łatwiejsze. Zaczynasz na poziomie {start}.",
      levelLabel: "Twój poziom",
      level: "Poziom {level}",
      levelScore: "Poprawne: {correct} z {total}",
      wrongShort: "Źle",
      lockedTitle: "Zobacz odpowiedzi do wszystkich dziesięciu pytań",
      lockedBody: "Odpowiedzi do pytań {from}–{to} zobaczysz, gdy będziesz ćwiczyć dalej, w przeglądarce i w aplikacji. Tam wyjaśnienie opisuje regułę w każdym zadaniu, w którym się pomylisz.",
      startRule2: "Wybierz odpowiedź i naciśnij Dalej. Możesz zmienić wybór, dopóki nie przejdziesz dalej, ale nie możesz wrócić.",
      startRule3: "Gdy czas minie, liczy się wybrana odpowiedź, a jeśli nic nie wybrano, pytanie liczy się jako błędne.",
      startRule4: "Test robisz jeden raz. Zegar biegnie dalej, nawet jeśli odświeżysz stronę.",
      startButton: "Rozpocznij test",
      next: "Dalej",
      finish: "Zakończ test",
      loadError: "Nie udało się wczytać zadań."
    }
  };

  function t(lang, key, values) {
    var s = (texts[lang] || texts.sv)[key] || texts.en[key] || key;
    return s.replace(/\{(\w+)\}/g, function (_, k) { return values && k in values ? values[k] : "{" + k + "}"; });
  }

  var letters = ["A", "B", "C", "D", "E", "F"];

  function Sample(root, lang) {
    this.root = root;
    this.lang = lang;
    this.index = 0;
    this.answers = [];
    this.puzzles = [];
    this.locked = false;
    // data-sample-mode="test": startskärm, val med Nästa och klockan sparad
    // (gratistestet, Petters beslut 2027-01-01). Proven på de andra
    // sidorna svarar med ett tryck som förut.
    this.testMode = root.getAttribute("data-sample-mode") === "test";
    // data-sample-adaptive="10": tio frågor ur en bank, nästa uppgift väljs
    // efter svaren som i appens adaptiva test (Petters beslut 2027-01-01).
    // Samma regler som SessionModel.swift och webbappens test.js: start på
    // nivå 4, ett steg upp vid rätt och ned vid fel, och nivån är snittet
    // av där svaren landade under sista tredjedelen.
    this.adaptive = parseInt(root.getAttribute("data-sample-adaptive") || "0", 10);
    this.bank = [];
    this.started = !this.testMode;
    this.selected = null;
    this.deadline = null;
  }

  Sample.prototype.load = function (url) {
    var self = this;
    fetch(url).then(function (r) { return r.json(); }).then(function (data) {
      if (self.adaptive) { self.bank = data.puzzles; self.length = self.adaptive; }
      else { self.puzzles = data.puzzles; self.length = data.puzzles.length; }
      self.restore();
      if (self.started) self.render(); else self.renderStart();
      self.alignToHash();
      window.addEventListener("hashchange", function () { self.alignToHash(); });
    }).catch(function () {
      self.root.querySelector(".sample-body").innerHTML = '<p class="caption">' + t(self.lang, "loadError") + "</p>";
    });
  };

  /* Med data-sample-once görs testet en gång (gratistestet, Petters beslut
     2026-12-27): svaren sparas i webbläsaren, aldrig på servern, och den
     som kommer tillbaka ser sitt resultat och facit, utan Gör om testet. */
  Sample.prototype.onceKey = function () {
    var key = this.root.getAttribute("data-sample-once");
    return key ? "matris.once." + key : null;
  };

  Sample.prototype.restore = function () {
    var key = this.onceKey();
    if (!key) return;
    try {
      var saved = JSON.parse(localStorage.getItem(key) || "null");
      if (saved && (saved.started || (saved.answers && saved.answers.length))) this.started = true;
      if (saved && typeof saved.deadline === "number" && saved.at === (saved.answers || []).length) this.deadline = saved.deadline;
      if (this.adaptive && saved && saved.ids) {
        var bank = this.bank;
        this.puzzles = saved.ids.map(function (id) { return bank.filter(function (p) { return p.id === id; })[0]; });
        if (this.puzzles.some(function (p) { return !p; })) { this.puzzles = []; return; }
      }
      if (saved && saved.answers && saved.answers.length && saved.answers.length <= this.length && saved.answers.length <= this.puzzles.length) {
        // Ett påbörjat test fortsätter där det slutade, så att en
        // omladdning varken ger en ny chans eller mer tid.
        this.answers = saved.answers;
        this.index = saved.answers.length;
        if (this.index === this.length) this.reported = true;
      }
    } catch (e) { /* utan lagring går testet att göra som förut */ }
  };

  Sample.prototype.save = function () {
    var key = this.onceKey();
    if (!key) return;
    var state = { answers: this.answers };
    if (this.testMode) { state.started = this.started; state.deadline = this.deadline; state.at = this.index; }
    if (this.adaptive) state.ids = this.puzzles.map(function (p) { return p.id; });
    try { localStorage.setItem(key, JSON.stringify(state)); } catch (e) { /* ingen lagring */ }
  };

  // Apples logga på köpknappen, samma som på sidornas knappar.
  var APPLE_LOGO = '<svg class="apple" viewBox="0 0 24 24" aria-hidden="true"><path fill="currentColor" d="M12.152 6.896c-.948 0-2.415-1.078-3.96-1.04-2.04.027-3.91 1.183-4.961 3.014-2.117 3.675-.546 9.103 1.519 12.09 1.013 1.454 2.208 3.09 3.792 3.039 1.52-.065 2.09-.987 3.935-.987 1.831 0 2.35.987 3.96.948 1.637-.026 2.676-1.48 3.676-2.948 1.156-1.688 1.636-3.325 1.662-3.415-.039-.013-3.182-1.221-3.22-4.857-.026-3.04 2.48-4.494 2.597-4.559-1.429-2.09-3.623-2.324-4.39-2.376-2-.156-3.675 1.09-4.61 1.09zM15.53 3.83c.843-1.012 1.4-2.427 1.245-3.83-1.207.052-2.662.805-3.532 1.818-.78.896-1.454 2.338-1.273 3.714 1.338.104 2.715-.688 3.559-1.701"/></svg>';

  // Stegen överst: ett streck per fråga. Under testet fylls de besvarade,
  // i resultatet blir de gröna och röda.
  Sample.prototype.steps = function (result) {
    var total = this.length;
    var html = '<div class="steps" role="img" aria-label="' +
      (result ? t(this.lang, "score", { correct: this.score(), total: total })
              : t(this.lang, "progressLabel", { n: this.index + 1, total: total })) + '">';
    for (var i = 0; i < total; i++) {
      var state = result ? (this.answers[i] === this.puzzles[i].answer ? "right" : "wrong")
        : (i < this.index ? "done" : (i === this.index ? "now" : ""));
      html += '<span class="' + state + '"></span>';
    }
    return html + "</div>";
  };

  Sample.prototype.score = function () {
    var n = 0;
    for (var i = 0; i < this.puzzles.length; i++) if (this.answers[i] === this.puzzles[i].answer) n += 1;
    return n;
  };

  // Håller modulen i bild när innehållet byts, utan att flytta sidan för
  // den som redan ser hela.
  Sample.prototype.keepInView = function () {
    var box = this.root.getBoundingClientRect();
    var view = window.innerHeight || document.documentElement.clientHeight;
    if (box.top >= 72 && box.bottom <= view) return;
    var calm = window.matchMedia && window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    this.root.scrollIntoView({ block: "start", behavior: calm ? "auto" : "smooth" });
  };

  // En länk till sektionen (#prova, #try) ska visa hela testet. Ryms inte
  // rubriken och testet tillsammans går sidan till testet.
  Sample.prototype.alignToHash = function () {
    var target = location.hash && document.querySelector(location.hash);
    if (!target || !target.contains(this.root) || target === this.root) return;
    var view = window.innerHeight || document.documentElement.clientHeight;
    var top = target.getBoundingClientRect().top, bottom = this.root.getBoundingClientRect().bottom;
    if (bottom - top > view) this.root.scrollIntoView({ block: "start", behavior: "auto" });
  };

  /* Med data-sample-seconds har varje fråga en klocka (gratistestet: en
     minut, Petters beslut 2026-12-27). Bara klockans egen text byts varje
     sekund. När tiden är slut räknas frågan som fel (svaret -1) och nästa
     kommer. Tiden räknas mot en fast sluttid, så en flik i bakgrunden
     får ingen extra tid. */
  Sample.prototype.stopTimer = function () {
    if (this.timer) clearInterval(this.timer);
    this.timer = null;
  };

  Sample.prototype.startTimer = function () {
    this.stopTimer();
    var seconds = parseInt(this.root.getAttribute("data-sample-seconds") || "0", 10);
    var clock = this.root.querySelector(".sample-timer");
    if (!seconds || !clock) return;
    // I testläget sparas sluttiden, så att en omladdning inte ger en ny minut.
    if (!this.testMode || !this.deadline) { this.deadline = Date.now() + seconds * 1000; this.save(); }
    var self = this, deadline = this.deadline;
    var tick = function () {
      var left = Math.max(0, Math.ceil((deadline - Date.now()) / 1000));
      clock.textContent = Math.floor(left / 60) + ":" + ("0" + (left % 60)).slice(-2);
      clock.classList.toggle("low", left <= 10);
      if (left === 0) { self.stopTimer(); self.timeUp(); }
    };
    tick();
    this.timer = setInterval(tick, 250);
  };

  Sample.prototype.timeUp = function () {
    if (this.locked) return;
    this.locked = true;
    var self = this;
    this.answers[this.index] = this.selected === null ? -1 : this.selected;
    this.deadline = null;
    this.save();
    if (window.matrisStat) window.matrisStat.track("web_sample_answered", { index: this.index + 1, is_correct: this.answers[this.index] === this.puzzles[this.index].answer });
    var clock = this.root.querySelector(".sample-timer");
    if (clock) clock.textContent = t(this.lang, "timeUp");
    var buttons = this.root.querySelectorAll(".option");
    for (var b = 0; b < buttons.length; b++) buttons[b].disabled = true;
    var nextButton = this.root.querySelector("[data-action=next]");
    if (nextButton) nextButton.disabled = true;
    setTimeout(function () { self.index += 1; self.render(); self.keepInView(); }, 900);
  };

  Sample.prototype.render = function () {
    if (this.index >= this.length) return this.renderResult();
    var self = this;
    var body = this.root.querySelector(".sample-body");
    if (this.adaptive && !this.puzzles[this.index]) { this.puzzles[this.index] = this.pick(); this.save(); }
    var puzzle = this.puzzles[this.index];
    var total = this.length;
    var html = this.steps(false) +
      '<div class="sample-head"><strong>' + t(this.lang, "task", { n: this.index + 1, total: total }) +
      // Klockan på frågans rad, så att modulen inte blir högre.
      (this.root.hasAttribute("data-sample-seconds") ? '<span class="sample-timer" role="timer" aria-label="' + t(this.lang, "timeLeft") + '"></span>' : "") +
      "</strong><span>" + t(this.lang, "prompt") + "</span></div>";
    html += '<div class="stage"><div class="matrix" role="img" aria-label="' + t(this.lang, "prompt") + '">';
    for (var i = 0; i < 9; i++) {
      html += '<div class="cell">' + (puzzle.cells[i] ? renderCell(puzzle.cells[i]) : renderMissing()) + "</div>";
    }
    html += '</div><ul class="options">';
    for (var o = 0; o < puzzle.options.length; o++) {
      html += '<li><button type="button" class="option" data-option="' + o + '" aria-label="' + t(this.lang, "optionLabel", { letter: letters[o] }) + '">' +
        '<span class="letter">' + letters[o] + "</span>" + renderCell(puzzle.options[o]) + "</button></li>";
    }
    html += "</ul></div>";
    if (this.testMode) {
      html += '<div class="sample-next"><button type="button" class="button primary" data-action="next" disabled>' +
        t(this.lang, this.index === total - 1 ? "finish" : "next") + "</button></div>";
    }
    body.innerHTML = html;
    this.locked = false;
    this.selected = null;
    this.startTimer();
    var buttons = body.querySelectorAll(".option");
    for (var b = 0; b < buttons.length; b++) {
      buttons[b].addEventListener("click", function (event) {
        if (self.testMode) self.select(event.currentTarget); else self.answer(event.currentTarget);
      });
    }
    if (this.testMode) {
      body.querySelector("[data-action=next]").addEventListener("click", function () { self.confirm(); });
    }
  };

  var START_LEVEL = 4;
  var FREE_REVIEW = 5;

  function clampLevel(level) { return Math.min(10, Math.max(1, level)); }

  // Nivån där svar i landade: ett steg upp vid rätt, ned vid fel.
  Sample.prototype.landed = function (i) {
    return clampLevel(this.puzzles[i].level + (this.answers[i] === this.puzzles[i].answer ? 1 : -1));
  };

  // Nästa uppgift: på nivån där förra svaret landade, slumpad bland de
  // uppgifter på nivån som inte visats i testet.
  Sample.prototype.pick = function () {
    var level = this.index === 0 ? START_LEVEL : this.landed(this.index - 1);
    var used = this.puzzles.slice(0, this.index).map(function (p) { return p.id; });
    var pool = this.bank.filter(function (p) { return p.level === level && used.indexOf(p.id) < 0; });
    if (!pool.length) pool = this.bank.filter(function (p) { return p.level === level; });
    return pool[Math.floor(Math.random() * pool.length)];
  };

  // Resultatnivån: snittet av där svaren landade under sista tredjedelen.
  Sample.prototype.resultLevel = function () {
    var tail = Math.max(1, Math.floor(this.length / 3)), sum = 0;
    for (var i = this.length - tail; i < this.length; i++) sum += this.landed(i);
    return clampLevel(Math.round(sum / tail));
  };

  /* Startskärmen i testläget: vad testet är, och klockan börjar först
     på Starta testet. */
  Sample.prototype.renderStart = function () {
    var self = this;
    var body = this.root.querySelector(".sample-body");
    var rules = [this.adaptive ? "startAdaptive" : "startRule1", "startRule2", "startRule3", "startRule4"].map(function (k) {
      return "<li>" + t(self.lang, k, { start: START_LEVEL }) + "</li>";
    }).join("");
    body.innerHTML = '<div class="sample-start">' +
      '<p class="result-label">' + t(this.lang, "startLabel") + "</p>" +
      "<h3>" + t(this.lang, "startTitle", { total: this.length }) + "</h3>" +
      "<ul>" + rules + "</ul>" +
      '<button type="button" class="button primary" data-action="start">' + t(this.lang, "startButton") + "</button>" +
      "</div>";
    body.querySelector("[data-action=start]").addEventListener("click", function () {
      self.started = true;
      self.save();
      self.render();
      self.keepInView();
    });
  };

  // Testläget: ett tryck väljer, Nästa svarar.
  Sample.prototype.select = function (button) {
    if (this.locked) return;
    this.selected = parseInt(button.getAttribute("data-option"), 10);
    var buttons = this.root.querySelectorAll(".option");
    for (var b = 0; b < buttons.length; b++) {
      var on = buttons[b] === button;
      buttons[b].classList.toggle("chosen", on);
      buttons[b].setAttribute("aria-pressed", on ? "true" : "false");
    }
    this.root.querySelector("[data-action=next]").disabled = false;
  };

  Sample.prototype.confirm = function () {
    if (this.locked || this.selected === null) return;
    this.locked = true;
    this.stopTimer();
    this.answers[this.index] = this.selected;
    this.deadline = null;
    this.index += 1;
    this.save();
    if (window.matrisStat) window.matrisStat.track("web_sample_answered", { index: this.index, is_correct: this.answers[this.index - 1] === this.puzzles[this.index - 1].answer });
    this.render();
    this.keepInView();
  };

  // Ett tryck är svaret. Valet syns en kort stund, sedan kommer nästa fråga.
  Sample.prototype.answer = function (button) {
    if (this.locked) return;
    this.locked = true;
    this.stopTimer();
    var self = this;
    this.answers[this.index] = parseInt(button.getAttribute("data-option"), 10);
    this.save();
    if (window.matrisStat) window.matrisStat.track("web_sample_answered", { index: this.index + 1, is_correct: this.answers[this.index] === this.puzzles[this.index].answer });
    button.classList.add("chosen");
    var buttons = this.root.querySelectorAll(".option");
    for (var b = 0; b < buttons.length; b++) buttons[b].disabled = true;
    setTimeout(function () {
      self.index += 1;
      self.render();
      self.keepInView();
    }, 380);
  };

  Sample.prototype.renderResult = function () {
    var self = this;
    if (!this.reported && window.matrisStat) {
      this.reported = true;
      window.matrisStat.track("web_sample_finished", { correct: this.score(), total: this.length });
    }
    this.save();
    var once = !!this.onceKey();
    var body = this.root.querySelector(".sample-body");
    var total = this.length;
    var appUrl = this.root.getAttribute("data-sample-app");
    var webUrl = this.root.getAttribute("data-sample-web");
    var buttons = webUrl
      ? '<div class="sample-two"><a class="button primary" href="' + escapeHtml(webUrl) + '">' + t(this.lang, "trainWeb") + "</a>" +
        (appUrl ? '<a class="button secondary" href="' + escapeHtml(appUrl) + '">' + APPLE_LOGO + t(this.lang, "trainApp") + "</a>" : "") + "</div>"
      : (appUrl ? '<a class="button primary wide" href="' + escapeHtml(appUrl) + '">' + APPLE_LOGO + t(this.lang, "getApp") + "</a>" : "");
    var html = this.steps(true) +
      '<div class="result"><p class="result-label">' + t(this.lang, this.adaptive ? "levelLabel" : "resultLabel") + "</p>" +
      (this.adaptive
        ? '<p class="result-score">' + t(this.lang, "level", { level: this.resultLevel() }) + '</p><p class="result-sub">' + t(this.lang, "levelScore", { correct: this.score(), total: total }) + "</p>"
        : '<p class="result-score">' + t(this.lang, "score", { correct: this.score(), total: total }) + "</p>") +
      "<h3>" + t(this.lang, webUrl ? "trainTitle" : "pitchTitle") + "</h3><p>" + t(this.lang, "pitchBody") + "</p></div>" +
      '<div class="sample-actions' + (webUrl ? " wide" : "") + '">' + buttons +
      // Gratistestet har ingen rad under knapparna (Petters beslut 2027-01-01).
      ((appUrl || webUrl) && !this.testMode ? '<p class="result-note">' + t(this.lang, "note") + "</p>" : "") +
      "</div>";
    html += '<details class="review"><summary>' + t(this.lang, "review") + "</summary><ol>";
    // I gratistestet visas facit för de fem första frågorna; resten står
    // låsta under en uppmaning att träna vidare (Petters beslut 2027-01-01).
    // De låsta raderna har inga förklaringar i sidan, bara gråa streck.
    var open = this.testMode ? Math.min(total, FREE_REVIEW) : total;
    for (var i = 0; i < total; i++) {
      var puzzle = this.puzzles[i];
      var right = this.answers[i] === puzzle.answer;
      var head = (this.adaptive ? t(this.lang, "level", { level: puzzle.level }) + " · " : "") + (right ? t(this.lang, "right") : t(this.lang, "wrongShort"));
      if (i >= open) {
        html += '<li class="locked ' + (right ? "right" : "wrong") + '"><div class="review-figure" aria-hidden="true"></div><div><strong>' + head +
          '</strong><span class="bar"></span><span class="bar short"></span></div></li>';
        continue;
      }
      var lines = puzzle.explanations[this.lang] || puzzle.explanations.sv;
      html += '<li class="' + (right ? "right" : "wrong") + '"><div class="review-figure">' + renderCell(puzzle.options[puzzle.answer]) + "</div><div><strong>" +
        (this.adaptive ? t(this.lang, "level", { level: puzzle.level }) + " · " : "") +
        (right ? t(this.lang, "right") : t(this.lang, "wrongAnswer", { letter: letters[puzzle.answer] })) + "</strong>" +
        lines.map(function (l) { return "<span>" + escapeHtml(l) + "</span>"; }).join("") + "</div></li>";
      if (i === open - 1 && open < total) {
        html += '<li class="review-cta"><div><h3>' + t(this.lang, "lockedTitle") + "</h3><p>" +
          t(this.lang, "lockedBody", { from: open + 1, to: total }) + "</p>" + buttons + "</div></li>";
      }
    }
    html += "</ol></details>" + (once ? "" : '<button type="button" class="restart" data-action="restart">' + t(this.lang, "restart") + "</button>");
    body.innerHTML = html;
    if (once) return;
    body.querySelector("[data-action=restart]").addEventListener("click", function () {
      self.index = 0; self.answers = []; self.render(); self.keepInView();
    });
  };

  function escapeHtml(s) {
    return String(s).replace(/[&<>"]/g, function (c) { return { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c]; });
  }

  /* ---- Start ------------------------------------------------------------ */

  function start() {
    installDefs();
    var lang = (document.documentElement.lang || "sv").slice(0, 2);
    var roots = document.querySelectorAll("[data-sample]");
    for (var i = 0; i < roots.length; i++) {
      new Sample(roots[i], lang).load(roots[i].getAttribute("data-sample"));
    }
    var decor = document.querySelectorAll("[data-cell-json]");
    for (var d = 0; d < decor.length; d++) {
      decor[d].innerHTML = renderCell(JSON.parse(decor[d].getAttribute("data-cell-json")));
    }
    /* Ett löst exempel på regelsidorna: nio rutor, svaret på plats och
       markerat. Ingenting att trycka på. */
    var solved = document.querySelectorAll("[data-matrix-json]");
    for (var m = 0; m < solved.length; m++) {
      var given = JSON.parse(solved[m].getAttribute("data-matrix-json"));
      var label = solved[m].getAttribute("data-matrix-label") || "";
      var grid = '<div class="matrix static" role="img" aria-label="' + escapeHtml(label) + '">';
      for (var c = 0; c < 9; c++) {
        var cell = given.cells[c];
        grid += '<div class="cell' + (c === given.revealed ? " revealed" : "") + '">' + (cell ? renderCell(cell) : renderMissing()) + "</div>";
      }
      solved[m].innerHTML = grid + "</div>";
    }
    /* En länk till "Om matristest" öppnar första frågan, så att texten
       syns utan ett klick till. */
    function openFromHash() {
      var target = location.hash && document.querySelector(location.hash);
      if (!target) return;
      var first = target.matches("details") ? target : target.querySelector("details");
      if (first) first.open = true;
    }
    window.addEventListener("hashchange", openFromHash);
    openFromHash();
  }

  /* Karusellen med testen på startsidorna (2026-12-12). Punkterna visar
     och väljer bild; svep och pilarna fungerar också. Ingen automatisk
     växling. */
  function startCarousels() {
    var all = document.querySelectorAll("[data-carousel]");
    for (var i = 0; i < all.length; i++) setupCarousel(all[i]);
  }
  function setupCarousel(root) {
    var track = root.querySelector(".carousel-track");
    var slides = track.children;
    var dots = root.querySelector(".carousel-dots");
    if (!track || slides.length < 2 || !dots) return;
    var label = dots.getAttribute("data-label") || "{n} / {total}";
    var buttons = [];
    for (var i = 0; i < slides.length; i++) {
      var b = document.createElement("button");
      b.type = "button";
      b.setAttribute("aria-label", label.replace("{n}", i + 1).replace("{total}", slides.length));
      b.addEventListener("click", (function (n) { return function () { go(n); }; })(i));
      dots.appendChild(b);
      buttons.push(b);
      slides[i].setAttribute("role", "group");
      slides[i].setAttribute("aria-roledescription", "slide");
    }
    // Ett steg är kortets bredd plus mellanrummet mellan korten.
    function step() { return slides.length > 1 ? slides[1].offsetLeft - slides[0].offsetLeft : track.clientWidth; }
    function current() { return Math.round(track.scrollLeft / step()); }
    function go(n) {
      n = Math.max(0, Math.min(slides.length - 1, n));
      var smooth = !window.matchMedia("(prefers-reduced-motion: reduce)").matches;
      track.scrollTo({ left: n * step(), behavior: smooth ? "smooth" : "auto" });
      mark(n);
    }
    function mark(n) {
      for (var i = 0; i < buttons.length; i++) {
        buttons[i].setAttribute("aria-current", i === n ? "true" : "false");
        slides[i].setAttribute("aria-hidden", i === n ? "false" : "true");
        var links = slides[i].querySelectorAll("a");
        for (var j = 0; j < links.length; j++) {
          if (i === n) links[j].removeAttribute("tabindex"); else links[j].setAttribute("tabindex", "-1");
        }
      }
    }
    var timer;
    track.addEventListener("scroll", function () {
      clearTimeout(timer);
      timer = setTimeout(function () { mark(current()); }, 80);
    });
    root.addEventListener("keydown", function (e) {
      if (e.key === "ArrowRight") { go(current() + 1); e.preventDefault(); }
      if (e.key === "ArrowLeft") { go(current() - 1); e.preventDefault(); }
    });
    mark(0);
  }
  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", startCarousels);
  else startCarousels();

  // phone.js (iPhonen på startsidan) ritar med samma funktioner och läser
  // samma texter för resultatet.
  window.MatrixRender = { renderCell: renderCell, renderMissing: renderMissing, t: t, appleLogo: APPLE_LOGO };

  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", start);
  else start();
})();
