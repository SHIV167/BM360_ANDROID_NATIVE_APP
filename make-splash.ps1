Add-Type -AssemblyName System.Drawing

$W = 1080; $H = 2400
$bmp = New-Object System.Drawing.Bitmap($W, $H)
$g = [System.Drawing.Graphics]::FromImage($bmp)
$g.SmoothingMode = 'AntiAlias'
$g.TextRenderingHint = 'AntiAliasGridFit'
$g.InterpolationMode = 'HighQualityBicubic'

# 1. Background: loader-banner-panorama.jpg cover-cropped
$src = [System.Drawing.Image]::FromFile('D:\b\assets\loader-banner-panorama.jpg')
$scale = [Math]::Max($W / $src.Width, $H / $src.Height)
$sw = $src.Width * $scale; $sh = $src.Height * $scale
$dx = ($W - $sw) / 2; $dy = ($H - $sh) / 2
$g.DrawImage($src, $dx, $dy, $sw, $sh)
$src.Dispose()

# 2. Dim overlay rgba(10,22,40,0.6)
$dim = New-Object System.Drawing.SolidBrush([System.Drawing.Color]::FromArgb(153, 10, 22, 40))
$g.FillRectangle($dim, 0, 0, $W, $H)
$dim.Dispose()

$white = New-Object System.Drawing.SolidBrush([System.Drawing.Color]::White)
$orange = New-Object System.Drawing.SolidBrush([System.Drawing.Color]::FromArgb(255, 107, 53))

# 3. Header block: logo + BM360 + BHARAT MANDAPAM
$logo = [System.Drawing.Image]::FromFile('D:\b\assets\bm360_logo.png')
$logoH = 95; $logoW = [int]($logoH * $logo.Width / $logo.Height)
$blockTop = 430
$g.DrawImage($logo, ($W - $logoW) / 2, $blockTop, $logoW, $logoH)
$logo.Dispose()

$subFont = New-Object System.Drawing.Font('Segoe UI Semibold', 34, [System.Drawing.FontStyle]::Bold, [System.Drawing.GraphicsUnit]::Pixel)
$catFont = New-Object System.Drawing.Font('Segoe UI Semibold', 30, [System.Drawing.FontStyle]::Regular, [System.Drawing.GraphicsUnit]::Pixel)

function DrawCentered($text, $font, $brush, $y) {
  $size = $g.MeasureString($text, $font)
  $g.DrawString($text, $font, $brush, ($W - $size.Width) / 2, $y)
}

DrawCentered 'BHARAT MANDAPAM' $subFont $orange ($blockTop + $logoH + 45)

# 4. Categories row: OPERATIONS | MAINTENANCE | HOUSEKEEPING
$catY = $blockTop + $logoH + 140
$labels = @('OPERATIONS', 'MAINTENANCE', 'HOUSEKEEPING')
$dividerW = 2; $gap = 22
$sizes = @()
$totalW = 0
foreach ($l in $labels) {
  $s = $g.MeasureString($l, $catFont)
  $sizes += ,([int]$s.Width)
  $totalW += [int]$s.Width
}
$totalW += ($labels.Count - 1) * ($dividerW + $gap * 2)
$x = ($W - $totalW) / 2
$divBrush = New-Object System.Drawing.SolidBrush([System.Drawing.Color]::FromArgb(102, 255, 255, 255))
for ($i = 0; $i -lt $labels.Count; $i++) {
  $g.DrawString($labels[$i], $catFont, $white, $x, $catY)
  $x += $sizes[$i] + $gap
  if ($i -lt $labels.Count - 1) {
    $g.FillRectangle($divBrush, $x, $catY + 3, $dividerW, 34)
    $x += $dividerW + $gap
  }
}

# 5. Spinner ring near bottom
$pen = New-Object System.Drawing.Pen([System.Drawing.Color]::White, 10)
$pen.StartCap = 'Round'; $pen.EndCap = 'Round'
$cxs = $W / 2; $cys = 2320; $r = 64
$g.DrawArc($pen, ($cxs - $r), ($cys - $r), ($r * 2), ($r * 2), 200, 280)
$pen.Dispose()

$g.Dispose()
$jpgEncoder = [System.Drawing.Imaging.ImageCodecInfo]::GetImageEncoders() | Where-Object { $_.MimeType -eq 'image/jpeg' }
$encParams = New-Object System.Drawing.Imaging.EncoderParameters(1)
$encParams.Param[0] = New-Object System.Drawing.Imaging.EncoderParameter([System.Drawing.Imaging.Encoder]::Quality, 88L)
$bmp.Save('D:\b\assets\splashscreen-loader.jpg', $jpgEncoder, $encParams)
$bmp.Dispose()
Write-Output "saved"
