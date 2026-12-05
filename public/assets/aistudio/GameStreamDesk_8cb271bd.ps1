#requires -version 5.1
Add-Type -AssemblyName System.Windows.Forms
Add-Type -AssemblyName System.Drawing
[System.Windows.Forms.Application]::EnableVisualStyles()

$script:RoomUrl = 'https://www.showroom-live.com/r/ff5825230357'
$script:YouTubeStudioUrl = 'https://studio.youtube.com/'
$script:TikTokLiveUrl = 'https://www.tiktok.com/studio/download'
$script:DiscordUrl = 'https://discord.com/app'
$script:ChatGPTUrl = 'https://chatgpt.com/'
$script:OneCommeUrl = 'https://onecomme.com/'
$script:NAirHome = 'https://n-air-app.nicovideo.jp/'
$script:NAirExe = 'C:\Program Files\N Air\N Air.exe'
$script:Checks = @()

$form = New-Object System.Windows.Forms.Form
$form.Text = 'Game Stream Desk'
$form.StartPosition = 'CenterScreen'
$form.Size = New-Object System.Drawing.Size(1060, 980)
$form.MinimumSize = New-Object System.Drawing.Size(960, 900)
$form.BackColor = [System.Drawing.Color]::FromArgb(14, 19, 32)
$form.ForeColor = [System.Drawing.Color]::White
$form.Font = New-Object System.Drawing.Font('Yu Gothic UI', 10)

$root = New-Object System.Windows.Forms.TableLayoutPanel
$root.Dock = 'Fill'
$root.Padding = New-Object System.Windows.Forms.Padding(26, 22, 26, 20)
$root.ColumnCount = 1
$root.RowCount = 5
$root.RowStyles.Add((New-Object System.Windows.Forms.RowStyle('Absolute', 86))) | Out-Null
$root.RowStyles.Add((New-Object System.Windows.Forms.RowStyle('Absolute', 174))) | Out-Null
$root.RowStyles.Add((New-Object System.Windows.Forms.RowStyle('Percent', 100))) | Out-Null
$root.RowStyles.Add((New-Object System.Windows.Forms.RowStyle('Absolute', 90))) | Out-Null
$root.RowStyles.Add((New-Object System.Windows.Forms.RowStyle('Absolute', 52))) | Out-Null
$form.Controls.Add($root)

function New-Label([string]$Text, [int]$Size = 10, [bool]$Bold = $false, [System.Drawing.Color]$Color = [System.Drawing.Color]::White) {
    $l = New-Object System.Windows.Forms.Label
    $l.Text = $Text
    $l.AutoSize = $true
    $l.ForeColor = $Color
    $style = [System.Drawing.FontStyle]::Regular
    if ($Bold) { $style = [System.Drawing.FontStyle]::Bold }
    $l.Font = New-Object System.Drawing.Font('Yu Gothic UI', $Size, $style)
    return $l
}

function New-Button([string]$Text, [System.Drawing.Color]$BackColor, [int]$Width = 180) {
    $b = New-Object System.Windows.Forms.Button
    $b.Text = $Text
    $b.Width = $Width
    $b.Height = 42
    $b.FlatStyle = 'Flat'
    $b.FlatAppearance.BorderSize = 0
    $b.BackColor = $BackColor
    $b.ForeColor = [System.Drawing.Color]::White
    $b.Font = New-Object System.Drawing.Font('Yu Gothic UI', 10, [System.Drawing.FontStyle]::Bold)
    $b.Cursor = 'Hand'
    return $b
}

function Find-StartMenuApp([string]$Pattern) {
    try {
        return Get-StartApps -ErrorAction Stop | Where-Object { $_.Name -match $Pattern } | Select-Object -First 1
    } catch {
        return $null
    }
}

function Start-StartMenuApp($Entry) {
    if ($Entry -and $Entry.AppID) {
        Start-Process -FilePath 'explorer.exe' -ArgumentList "shell:AppsFolder\$($Entry.AppID)"
        return $true
    }
    return $false
}

function Install-WinGetPackage([string]$PackageId, [string]$Source = 'winget') {
    $wingetCommand = Get-Command winget.exe -ErrorAction SilentlyContinue
    if (-not $wingetCommand) { $wingetCommand = Get-Command winget -ErrorAction SilentlyContinue }
    if (-not $wingetCommand) { return $false }

    $arguments = "install --id $PackageId --exact --source $Source --accept-package-agreements --accept-source-agreements --silent"
    try {
        $process = Start-Process -FilePath $wingetCommand.Source -ArgumentList $arguments -Wait -PassThru -WindowStyle Hidden
        return ($process.ExitCode -eq 0)
    } catch {
        return $false
    }
}

function Open-OfficialInstallPage([string]$AppName, [string]$Url) {
    [System.Windows.Forms.MessageBox]::Show("$AppNameは自動インストールに対応していないため、公式ページを開きます。ページの案内に沿ってインストールしてください。", '公式ページを開きます', 'OK', 'Information') | Out-Null
    Start-Process $Url
}

# Header
$header = New-Object System.Windows.Forms.Panel
$header.Dock = 'Fill'
$title = New-Label 'GAME STREAM DESK' 23 $true
$title.Location = New-Object System.Drawing.Point(0, 0)
$subtitle = New-Label 'SHOWROOM・YouTube・TikTokと、ゲーム／通話／ChatGPT音声の配信準備' 10 $false ([System.Drawing.Color]::FromArgb(177, 190, 213))
$subtitle.Location = New-Object System.Drawing.Point(2, 43)
$header.Controls.AddRange(@($title, $subtitle))
$root.Controls.Add($header, 0, 0)

# Launch cards
$launchPanel = New-Object System.Windows.Forms.Panel
$launchPanel.Dock = 'Fill'
$launchPanel.BackColor = [System.Drawing.Color]::FromArgb(25, 33, 51)
$launchPanel.Padding = New-Object System.Windows.Forms.Padding(18, 14, 18, 12)
$launchTitle = New-Label '配信に使うアプリとページを開く' 12 $true
$launchTitle.Location = New-Object System.Drawing.Point(16, 10)
$btnRoom = New-Button 'SHOWROOM' ([System.Drawing.Color]::FromArgb(218, 71, 115)) 155
$btnRoom.Location = New-Object System.Drawing.Point(16, 43)
$btnYoutube = New-Button 'YouTube Studio' ([System.Drawing.Color]::FromArgb(196, 52, 52)) 155
$btnYoutube.Location = New-Object System.Drawing.Point(180, 43)
$btnTikTok = New-Button 'TikTok LIVE' ([System.Drawing.Color]::FromArgb(42, 46, 59)) 145
$btnTikTok.Location = New-Object System.Drawing.Point(344, 43)
$btnCopyRoom = New-Button 'ルームURLをコピー' ([System.Drawing.Color]::FromArgb(79, 92, 116)) 175
$btnCopyRoom.Location = New-Object System.Drawing.Point(498, 43)
$btnOneComme = New-Button 'わんコメを開く' ([System.Drawing.Color]::FromArgb(96, 118, 83)) 160
$btnOneComme.Location = New-Object System.Drawing.Point(682, 43)
$btnDiscord = New-Button 'Discord' ([System.Drawing.Color]::FromArgb(88, 101, 242)) 130
$btnDiscord.Location = New-Object System.Drawing.Point(16, 94)
$btnSteam = New-Button 'Steamを起動' ([System.Drawing.Color]::FromArgb(59, 72, 87)) 145
$btnSteam.Location = New-Object System.Drawing.Point(155, 94)
$btnChatGPT = New-Button 'ChatGPT音声' ([System.Drawing.Color]::FromArgb(16, 120, 106)) 150
$btnChatGPT.Location = New-Object System.Drawing.Point(309, 94)
$btnNair = New-Button 'N Airを起動' ([System.Drawing.Color]::FromArgb(69, 112, 219)) 145
$btnNair.Location = New-Object System.Drawing.Point(468, 94)
$nairStatus = New-Label '' 9 $false ([System.Drawing.Color]::FromArgb(177, 190, 213))
$nairStatus.Location = New-Object System.Drawing.Point(628, 105)
$launchPanel.Controls.AddRange(@($launchTitle, $btnRoom, $btnYoutube, $btnTikTok, $btnCopyRoom, $btnOneComme, $btnDiscord, $btnSteam, $btnChatGPT, $btnNair, $nairStatus))
$root.Controls.Add($launchPanel, 0, 1)

# Checklist card
$checkPanel = New-Object System.Windows.Forms.Panel
$checkPanel.Dock = 'Fill'
$checkPanel.BackColor = [System.Drawing.Color]::FromArgb(25, 33, 51)
$checkPanel.Padding = New-Object System.Windows.Forms.Padding(18)
$root.Controls.Add($checkPanel, 0, 2)
$checkTitle = New-Label '配信前チェック' 14 $true
$checkTitle.Location = New-Object System.Drawing.Point(18, 16)
$checkPanel.Controls.Add($checkTitle)
$progressLabel = New-Label '0 / 9 完了' 9 $false ([System.Drawing.Color]::FromArgb(177, 190, 213))
$progressLabel.Location = New-Object System.Drawing.Point(870, 21)
$checkPanel.Controls.Add($progressLabel)

$steps = @(
    'Steam（または別のゲーム）を起動し、配信するゲーム画面を表示した',
    'N Airでゲーム画面を映すシーンを選んだ',
    'ゲーム音とマイクの音量メーターを確認した',
    'Discord通話とChatGPT音声会話を開始し、N Airのデスクトップ音声メーターで反応を確認した（ヘッドホン推奨）',
    'SHOWROOMの外部エンコーダーから今回の配信URLとアクセスキーを設定した',
    'N Airのサブ配信にYouTubeの配信先を設定した',
    'TikTok LIVEのPC配信が利用できる場合、N Airの追加配信先を設定した',
    'わんコメにSHOWROOMのルームURLを貼り、接続をオンにしてコメントを確認した',
    '各サイトの配信開始を確認し、映像・音声とコメントを確認した'
)
$y = 54
foreach ($step in $steps) {
    $cb = New-Object System.Windows.Forms.CheckBox
    $cb.Text = $step
    $cb.AutoSize = $false
    $cb.Width = 850
    $cb.Height = 42
    $cb.Location = New-Object System.Drawing.Point(18, $y)
    $cb.ForeColor = [System.Drawing.Color]::FromArgb(226, 233, 246)
    $cb.Font = New-Object System.Drawing.Font('Yu Gothic UI', 10)
    $cb.Add_CheckedChanged({
        $done = @($script:Checks | Where-Object { $_.Checked }).Count
        $progressLabel.Text = "$done / $($script:Checks.Count) 完了"
    })
    $script:Checks += $cb
    $checkPanel.Controls.Add($cb)
    $y += 47
}

# Start order / live safety note
$guide = New-Object System.Windows.Forms.Panel
$guide.Dock = 'Fill'
$guide.BackColor = [System.Drawing.Color]::FromArgb(33, 43, 65)
$guide.Padding = New-Object System.Windows.Forms.Padding(18, 11, 18, 8)
$guideTitle = New-Label '音声・コメントの流れ' 11 $true ([System.Drawing.Color]::FromArgb(125, 174, 255))
$guideTitle.Location = New-Object System.Drawing.Point(16, 10)
$guideText = New-Label 'ChatGPT音声会話・Discord・ゲーム音 → N Airのデスクトップ音声 → 配信先。わんコメはコメント用で、SHOWROOMのルームURLを貼って接続します。' 9 $false ([System.Drawing.Color]::FromArgb(220, 228, 242))
$guideText.Location = New-Object System.Drawing.Point(16, 40)
$guideNote = New-Label 'SHOWROOMはN Airで映像送信後、ルーム画面の「ライブ開始」も操作してください。' 9 $false ([System.Drawing.Color]::FromArgb(177, 190, 213))
$guideNote.Location = New-Object System.Drawing.Point(16, 62)
$guide.Controls.AddRange(@($guideTitle, $guideText, $guideNote))
$root.Controls.Add($guide, 0, 3)

# Footer
$footer = New-Object System.Windows.Forms.FlowLayoutPanel
$footer.Dock = 'Fill'
$footer.FlowDirection = 'LeftToRight'
$footer.WrapContents = $false
$footer.Padding = New-Object System.Windows.Forms.Padding(0, 8, 0, 0)
$note = New-Label 'Steam・Discord・ChatGPT・N Airは未導入ならWinGetで導入。わんコメとTikTok LIVE Studioは公式ページを開きます。配信キーは保存しません。' 9 $false ([System.Drawing.Color]::FromArgb(177, 190, 213))
$footer.Controls.Add($note)
$root.Controls.Add($footer, 0, 4)

$btnRoom.Add_Click({ Start-Process $script:RoomUrl })
$btnYoutube.Add_Click({ Start-Process $script:YouTubeStudioUrl })
$btnTikTok.Add_Click({
    $liveStudio = Find-StartMenuApp 'TikTok.*LIVE Studio|LIVE Studio'
    if ($liveStudio) {
        [void](Start-StartMenuApp $liveStudio)
    } else {
        Open-OfficialInstallPage 'TikTok LIVE Studio' $script:TikTokLiveUrl
    }
})
$btnChatGPT.Add_Click({
    $chatGptApp = Find-StartMenuApp '^ChatGPT$|OpenAI.*ChatGPT'
    if ($chatGptApp) {
        [void](Start-StartMenuApp $chatGptApp)
    } elseif (Install-WinGetPackage '9NT1R1C2HH7J' 'msstore') {
        $chatGptApp = Find-StartMenuApp '^ChatGPT$|OpenAI.*ChatGPT'
        if (-not (Start-StartMenuApp $chatGptApp)) { Start-Process $script:ChatGPTUrl }
    } else {
        Open-OfficialInstallPage 'ChatGPT' 'https://chatgpt.com/download/'
    }
})
$btnCopyRoom.Add_Click({
    [System.Windows.Forms.Clipboard]::SetText($script:RoomUrl)
    [System.Windows.Forms.MessageBox]::Show('SHOWROOMのルームURLをコピーしました。わんコメの「視聴URL」に貼り付けてください。', 'URLをコピーしました', 'OK', 'Information') | Out-Null
})
$btnSteam.Add_Click({
    $steamPath = $null
    try {
        $steamReg = Get-ItemProperty -Path 'HKCU:\Software\Valve\Steam' -ErrorAction Stop
        if ($steamReg.SteamExe) { $steamPath = $steamReg.SteamExe }
    } catch { }
    $steamCandidates = @(
        $steamPath,
        (Join-Path ${env:ProgramFiles(x86)} 'Steam\steam.exe'),
        (Join-Path $env:ProgramFiles 'Steam\steam.exe')
    ) | Where-Object { $_ -and (Test-Path -LiteralPath $_) }
    if ($steamCandidates.Count -gt 0) {
        Start-Process -FilePath $steamCandidates[0]
    } elseif (Install-WinGetPackage 'Valve.Steam') {
        $steamReg = Get-ItemProperty -Path 'HKCU:\Software\Valve\Steam' -ErrorAction SilentlyContinue
        if ($steamReg -and $steamReg.SteamExe -and (Test-Path -LiteralPath $steamReg.SteamExe)) {
            Start-Process -FilePath $steamReg.SteamExe
        } else {
            Start-Process 'steam://open/main'
        }
    } else {
        Open-OfficialInstallPage 'Steam' 'https://store.steampowered.com/about/'
    }
})
$btnOneComme.Add_Click({
    $oneCommePath = @(
        (Join-Path $env:LOCALAPPDATA 'Programs\OneComme\OneComme.exe'),
        (Join-Path $env:LOCALAPPDATA 'Programs\onecomme\OneComme.exe'),
        (Join-Path $env:ProgramFiles 'OneComme\OneComme.exe')
    ) | Where-Object { Test-Path -LiteralPath $_ } | Select-Object -First 1
    if ($oneCommePath) {
        Start-Process -FilePath $oneCommePath
    } else {
        $startMenuApp = Find-StartMenuApp 'OneComme|わんコメ'
        if (Start-StartMenuApp $startMenuApp) {
            return
        } else {
            Open-OfficialInstallPage 'わんコメ' 'https://onecomme.com/download/'
        }
    }
})
$btnDiscord.Add_Click({
    $discordApp = Find-StartMenuApp '^Discord$|Discord'
    if ($discordApp) {
        [void](Start-StartMenuApp $discordApp)
        return
    }
    $discordPaths = @(
        (Join-Path $env:LOCALAPPDATA 'Discord\Update.exe'),
        (Join-Path $env:ProgramFiles 'Discord\Discord.exe')
    ) | Where-Object { Test-Path -LiteralPath $_ }
    if ($discordPaths.Count -gt 0) {
        if ($discordPaths[0] -match 'Update\.exe$') {
            Start-Process -FilePath $discordPaths[0] -ArgumentList '--processStart Discord.exe'
        } else {
            Start-Process -FilePath $discordPaths[0]
        }
    } elseif (Install-WinGetPackage 'Discord.Discord') {
        $discordApp = Find-StartMenuApp '^Discord$|Discord'
        if (-not (Start-StartMenuApp $discordApp)) { Start-Process $script:DiscordUrl }
    } else {
        Open-OfficialInstallPage 'Discord' 'https://discord.com/download'
    }
})
$btnNair.Add_Click({
    if (Test-Path -LiteralPath $script:NAirExe) {
        Start-Process -FilePath $script:NAirExe
    } elseif (Install-WinGetPackage 'niconico.nair.live') {
        if (Test-Path -LiteralPath $script:NAirExe) {
            Start-Process -FilePath $script:NAirExe
        } else {
            Open-OfficialInstallPage 'N Air' $script:NAirHome
        }
    } else {
        Open-OfficialInstallPage 'N Air' $script:NAirHome
    }
})

$timer = New-Object System.Windows.Forms.Timer
$timer.Interval = 1500
$timer.Add_Tick({
    $running = Get-Process -Name 'N Air' -ErrorAction SilentlyContinue
    if ($running) {
        $nairStatus.Text = '● 起動中'
        $nairStatus.ForeColor = [System.Drawing.Color]::FromArgb(113, 221, 164)
        $btnNair.Text = 'N Airを前面に表示'
    } else {
        $nairStatus.Text = if (Test-Path -LiteralPath $script:NAirExe) { '● 起動できます' } else { '● N Air.exeを指定してください' }
        $nairStatus.ForeColor = [System.Drawing.Color]::FromArgb(177, 190, 213)
        $btnNair.Text = 'N Airを起動'
    }
})
$timer.Start()
$form.Add_FormClosed({ $timer.Stop(); $timer.Dispose() })
[void]$form.ShowDialog()
