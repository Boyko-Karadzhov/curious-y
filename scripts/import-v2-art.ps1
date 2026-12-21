param(
    [string[]]$Units,
    [switch]$UpdateMetrics
)
$ErrorActionPreference = 'Stop'
Add-Type -AssemblyName System.Drawing
$drawingRefs = @([System.Drawing.Bitmap].Assembly.Location, [System.Drawing.Rectangle].Assembly.Location, 'System.Runtime')
$drawingRefs += [System.Drawing.Bitmap].Assembly.GetReferencedAssemblies() | ForEach-Object { [System.Reflection.Assembly]::Load($_).Location }
Add-Type -ReferencedAssemblies ($drawingRefs | Select-Object -Unique) -TypeDefinition @'
using System;
using System.Drawing;
using System.Drawing.Imaging;
using System.Drawing.Drawing2D;

public static class V2ArtImport {
  static Bitmap KeyMagenta(Bitmap input) {
    int w = input.Width, h = input.Height;
    var output = new Bitmap(w, h, PixelFormat.Format32bppArgb);
    // Sample corner color to adapt to slight magenta compression shifts (e.g. 254,0,254)
    var bg = input.GetPixel(2, 2);
    bool isMagentaBg = bg.R > 180 && bg.B > 180 && bg.G < 90;
    for (int y = 0; y < h; y++) {
      for (int x = 0; x < w; x++) {
        var c = input.GetPixel(x, y);
        if (c.A == 0) continue;
        if (!isMagentaBg) {
          // If the image already has real transparency, preserve it.
          output.SetPixel(x, y, c);
          continue;
        }
        double spill = Math.Max(0, Math.Min(c.R, c.B) - c.G);
        double a = 1.0 - Math.Min(1.0, Math.Max(0.0, spill - 18.0) / 155.0);
        if (a < 0.05) continue;
        int r = (int)Math.Max(0, Math.Min(255, (c.R - 255.0 * (1.0 - a)) / a));
        int b = (int)Math.Max(0, Math.Min(255, (c.B - 255.0 * (1.0 - a)) / a));
        int g = (int)Math.Min(255, c.G / a);
        if (spill > 24) g = Math.Min(g, Math.Max(r, b));
        output.SetPixel(x, y, Color.FromArgb((int)(a * c.A), r, g, b));
      }
    }
    return output;
  }

  static Rectangle Bounds(Bitmap image, Rectangle cell) {
    int left = cell.Right, top = cell.Bottom, right = cell.X, bottom = cell.Y, count = 0;
    for (int y = cell.Y; y < cell.Bottom; y++) {
      for (int x = cell.X; x < cell.Right; x++) {
        if (image.GetPixel(x, y).A > 90) {
          if (x < left) left = x;
          if (x > right) right = x;
          if (y < top) top = y;
          if (y > bottom) bottom = y;
          count++;
        }
      }
    }
    if (count < 200) throw new Exception("Empty frame in cell " + cell);
    return Rectangle.FromLTRB(left, top, right + 1, bottom + 1);
  }

  static int FindBestHorizontalCut(Bitmap img, int nominalY, int radius) {
    int bestY = nominalY, bestScore = int.MaxValue;
    int w = img.Width, h = img.Height;
    for (int d = 0; d <= radius; d++) {
      foreach (int sign in new int[] { 1, -1 }) {
        int y = nominalY + sign * d;
        if (y < 4 || y >= h - 4) continue;
        int score = 0;
        for (int x = 0; x < w; x++) {
          for (int dy = -1; dy <= 1; dy++) {
            if (img.GetPixel(x, y + dy).A > 90) score++;
          }
        }
        if (score == 0) return y;
        if (score < bestScore) { bestScore = score; bestY = y; }
      }
    }
    return bestY;
  }

  static int FindBestVerticalCut(Bitmap img, int nominalX, int top, int bottom, int radius) {
    int bestX = nominalX, bestScore = int.MaxValue;
    int w = img.Width;
    for (int d = 0; d <= radius; d++) {
      foreach (int sign in new int[] { 1, -1 }) {
        int x = nominalX + sign * d;
        if (x < 4 || x >= w - 4) continue;
        int score = 0;
        for (int y = top; y < bottom; y++) {
          for (int dx = -1; dx <= 1; dx++) {
            if (img.GetPixel(x + dx, y).A > 90) score++;
          }
        }
        if (score == 0) return x;
        if (score < bestScore) { bestScore = score; bestX = x; }
      }
    }
    return bestX;
  }

  public static int Run(string source, string destination) {
    using (var raw = new Bitmap(source))
    using (var keyed = KeyMagenta(raw)) {
      int w = keyed.Width, h = keyed.Height;
      var rowCuts = new int[] {
        0,
        FindBestHorizontalCut(keyed, (int)Math.Round(h / 3.0), (int)Math.Round(h * 0.11)),
        FindBestHorizontalCut(keyed, (int)Math.Round(2.0 * h / 3.0), (int)Math.Round(h * 0.11)),
        h
      };
      var cuts = new int[3, 5];
      for (int row = 0; row < 3; row++) {
        cuts[row, 0] = 0;
        cuts[row, 4] = w;
        for (int col = 1; col < 4; col++) {
          cuts[row, col] = FindBestVerticalCut(keyed, (int)Math.Round(col * w / 4.0), rowCuts[row], rowCuts[row + 1], (int)Math.Round(w * 0.08));
        }
      }

      var boxes = new Rectangle[12];
      var pivots = new float[12];
      float scaleAll = 10f;
      for (int i = 0; i < 12; i++) {
        int row = i / 4, col = i % 4;
        var cellRect = new Rectangle(cuts[row, col], rowCuts[row], cuts[row, col + 1] - cuts[row, col], rowCuts[row + 1] - rowCuts[row]);
        var box = Bounds(keyed, cellRect);
        boxes[i] = box;
        long sum = 0, count = 0;
        int low = box.Bottom - Math.Max(8, box.Height / 5);
        for (int yy = low; yy < box.Bottom; yy++) {
          for (int xx = box.Left; xx < box.Right; xx++) {
            if (keyed.GetPixel(xx, yy).A > 120) { sum += xx; count++; }
          }
        }
        pivots[i] = count > 0 ? (float)sum / count : box.Left + box.Width / 2f;
        scaleAll = Math.Min(scaleAll, 206f / box.Height);
        float maxSide = Math.Max(pivots[i] - box.Left, box.Right - pivots[i]);
        if (maxSide > 1f) scaleAll = Math.Min(scaleAll, 114f / maxSide);
      }

      int idleHeight = 160;
      using (var atlas = new Bitmap(1024, 768, PixelFormat.Format32bppArgb))
      using (var g = Graphics.FromImage(atlas)) {
        for (int i = 0; i < 12; i++) {
          using (var cell = new Bitmap(256, 256, PixelFormat.Format32bppArgb)) {
            var box = boxes[i];
            float drawW = box.Width * scaleAll;
            float drawH = box.Height * scaleAll;
            float drawX = 128f + (box.Left - pivots[i]) * scaleAll;
            float drawY = 232f - drawH;
            // Clamp inside 4px safe margin if extreme weapon overhangs
            if (drawX < 4f) drawX = 4f;
            if (drawX + drawW > 252f) drawX = 252f - drawW;
            if (drawY < 4f) drawY = 4f;
            using (var cg = Graphics.FromImage(cell)) {
              cg.InterpolationMode = InterpolationMode.HighQualityBicubic;
              cg.SmoothingMode = SmoothingMode.HighQuality;
              cg.PixelOffsetMode = PixelOffsetMode.HighQuality;
              cg.DrawImage(keyed, new RectangleF(drawX, drawY, drawW, drawH), box, GraphicsUnit.Pixel);
            }
            g.DrawImageUnscaled(cell, (i % 4) * 256, (i / 4) * 256);
            if (i == 0) {
              var pBox = Bounds(cell, new Rectangle(0, 0, 256, 256));
              idleHeight = pBox.Height;
              pBox.Inflate(6, 6);
              pBox.Intersect(new Rectangle(0, 0, 256, 256));
              using (var portrait = cell.Clone(pBox, PixelFormat.Format32bppArgb)) {
                portrait.Save(destination + "/portrait.png", ImageFormat.Png);
              }
            }
          }
        }
        atlas.Save(destination + "/atlas.png", ImageFormat.Png);
      }
      return idleHeight;
    }
  }
}
'@

$repo = [System.IO.Path]::GetFullPath("$PSScriptRoot/..")
$sourceDir = Join-Path $repo "docs/art/units-v2"
$files = if ($Units -and $Units.Count -gt 0) {
    $Units | ForEach-Object { Get-Item (Join-Path $sourceDir "$_-source.png") }
} else {
    Get-ChildItem -Path $sourceDir -Filter "*-source.png" | Sort-Object Name
}

$metricsPath = Join-Path $repo "src/lib/kingdom/unitArtMetrics.json"
$metrics = @{}
if (Test-Path $metricsPath) {
    $existing = Get-Content -Raw -LiteralPath $metricsPath | ConvertFrom-Json
    foreach ($prop in $existing.PSObject.Properties) {
        $metrics[$prop.Name] = [int]$prop.Value
    }
}

foreach ($file in $files) {
    $id = $file.BaseName -replace '-source$', ''
    $dest = Join-Path $repo "public/assets/units/$id-v2"
    New-Item -ItemType Directory -Force -Path $dest | Out-Null
    $idleHeight = [V2ArtImport]::Run($file.FullName, $dest)
    $metrics[$id] = $idleHeight
    Write-Output "Imported $id -> $dest (idleHeight=$idleHeight)"
}

if ($UpdateMetrics) {
    $ordered = [ordered]@{}
    foreach ($k in ($metrics.Keys | Sort-Object)) {
        $ordered[$k] = $metrics[$k]
    }
    $ordered | ConvertTo-Json | Set-Content -LiteralPath $metricsPath -Encoding utf8
    Write-Output "Updated $metricsPath ($($ordered.Count) units)"
}
