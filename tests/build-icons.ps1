# Build the PlayMend mark in 128-unit coordinates with supersampling.
Add-Type -AssemblyName System.Drawing
foreach($n in 16,24,32,48,64,128,512) {
  $canvas=[Drawing.Bitmap]::new($n*4,$n*4)
  $g=[Drawing.Graphics]::FromImage($canvas)
  $g.SmoothingMode='AntiAlias'
  $g.ScaleTransform($n/32,$n/32)
  $tile=[Drawing.Drawing2D.GraphicsPath]::new()
  $tile.AddArc(2,2,56,56,180,90)
  $tile.AddArc(70,2,56,56,270,90)
  $tile.AddArc(70,70,56,56,0,90)
  $tile.AddArc(2,70,56,56,90,90)
  $tile.CloseFigure()
  $color=[Drawing.Drawing2D.LinearGradientBrush]::new([Drawing.Point]::new(20,2),[Drawing.Point]::new(105,126),[Drawing.ColorTranslator]::FromHtml('#95FFCD'),[Drawing.ColorTranslator]::FromHtml('#12BFAE'))
  $g.FillPath($color,$tile)
  $play=[Drawing.Drawing2D.GraphicsPath]::new()
  $play.AddBezier(34,33,34,24,40,21,48,25)
  $play.AddLine(48,25,104,56)
  $play.AddBezier(104,56,111,60,111,68,104,72)
  $play.AddLine(104,72,48,103)
  $play.AddBezier(48,103,40,107,34,104,34,95)
  $play.CloseFigure()
  $ink=[Drawing.SolidBrush]::new([Drawing.ColorTranslator]::FromHtml('#092939'))
  $g.FillPath($ink,$play)
  $pen=[Drawing.Pen]::new($color,11)
  $pen.LineJoin='Round'
  $pen.StartCap='Round'
  $pen.EndCap='Round'
  $g.DrawLines($pen,[Drawing.Point[]]@('48,63','60,75','88,46'))
  $out=[Drawing.Bitmap]::new($n,$n)
  $down=[Drawing.Graphics]::FromImage($out)
  $down.InterpolationMode='HighQualityBicubic'
  $down.PixelOffsetMode='HighQuality'
  $down.DrawImage($canvas,0,0,$n,$n)
  $file=if($n -eq 512){"$PSScriptRoot/../PlayMend.png"}else{"$PSScriptRoot/../extension/icons/icon$n.png"}
  $out.Save($file,[Drawing.Imaging.ImageFormat]::Png)
  foreach($item in $down,$out,$pen,$ink,$play,$color,$tile,$g,$canvas){$item.Dispose()}
}
