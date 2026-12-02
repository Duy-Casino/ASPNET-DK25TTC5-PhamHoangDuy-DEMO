# Chèn lời trình bày (thuyet-minh-slide/slide-NN.m4a) vào từng slide, lưu thành bản có tiếng.
# Mỗi slide: âm thanh tự phát khi vào slide, ẩn biểu tượng loa khi trình chiếu, slide tự chuyển 1 giây sau khi đọc xong
# (vẫn bấm chuột để chuyển sớm được). File slide gốc giữ nguyên.
# Chạy sau ghep_tieng_slide.py:   powershell -ExecutionPolicy Bypass -File thesis/abs/chen_tieng_slide.ps1
$ErrorActionPreference = 'Stop'
$Dir = Split-Path -Parent $MyInvocation.MyCommand.Path
$Src = Join-Path $Dir 'ThuyetTrinh_PhamHoangDuy_170125375.pptx'
$Out = Join-Path $Dir 'ThuyetTrinh_PhamHoangDuy_170125375_CoTieng.pptx'
$Audio = Join-Path $Dir 'thuyet-minh-slide'
$List = Get-Content (Join-Path $Audio 'danh-sach.json') -Raw -Encoding UTF8 | ConvertFrom-Json

$job = Start-Job -ScriptBlock { param($Src, $Out, $Audio, $List)
  $pp = New-Object -ComObject PowerPoint.Application
  try {
    $p = $pp.Presentations.Open($Src, -1, 0, 0)   # chỉ đọc, không mở cửa sổ
    $W = $p.PageSetup.SlideWidth; $H = $p.PageSetup.SlideHeight
    foreach ($r in $List) {
      $s = $p.Slides.Item([int]$r.slide)
      $f = Join-Path $Audio ('slide-{0:D2}.m4a' -f [int]$r.slide)
      $sh = $s.Shapes.AddMediaObject2($f, 0, -1, $W - 36, $H - 36, 28, 28)
      $sh.Name = 'Lời trình bày'
      $ps = $sh.AnimationSettings.PlaySettings
      $ps.PlayOnEntry = -1; $ps.HideWhileNotPlaying = -1; $ps.StopAfterSlides = 1
      $t = $s.SlideShowTransition
      $t.AdvanceOnClick = -1; $t.AdvanceOnTime = -1; $t.AdvanceTime = [double]$r.giay + 1.0
      'slide {0}: {1}s' -f $r.slide, $r.giay
    }
    $p.SaveAs($Out, 24)   # ppSaveAsOpenXMLPresentation
    'saved'
    $p.Close()
  } finally { $pp.Quit() }
} -ArgumentList $Src, $Out, $Audio, $List
if (Wait-Job $job -Timeout 300) { Receive-Job $job } else { 'TIMEOUT'; Receive-Job $job; Stop-Job $job }
