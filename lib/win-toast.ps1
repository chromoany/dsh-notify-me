# Posts or withdraws one Windows toast for dsh-notify-me.
#
# Called by lib/win-toast.js (host half) as:
#   powershell.exe -NoProfile -NonInteractive -ExecutionPolicy Bypass -File win-toast.ps1 \
#       -Base64 <base64 JSON payload> [-RemoveTag <history tag>]
#
# The toast is posted under dsh-notify-me's own AUMID: lib/win-toast.js
# registers it (a DisplayName, an IconUri app logo, a CustomActivator and the
# COM server that activator names) before the first toast goes out. Borrowing
# the DSH shell's AUMID instead made Windows route every activation to DSH's
# activator, which silently dropped it - the buttons only dismissed the toast
# (issue #41). Every button and the body activate in the background into
# lib/win-toast-activator.ps1: protocol activation is not dispatched reliably
# for an unpackaged app (it was not on 19045 or 22631 - issues #41, #74), so the
# plugin does not rely on it and does not guess from the build number.

param(
    [Parameter(Mandatory = $true)][string]$Base64,
    [string]$RemoveTag = ""
)

$ErrorActionPreference = "Stop"

[Windows.UI.Notifications.ToastNotificationManager, Windows.UI.Notifications, ContentType = WindowsRuntime] | Out-Null
[Windows.Data.Xml.Dom.XmlDocument, Windows.Data.Xml.Dom.XmlDocument, ContentType = WindowsRuntime] | Out-Null

function XmlEscape([string]$Value) {
    if ($null -eq $Value) { return "" }
    return $Value.Replace("&", "&amp;").Replace("<", "&lt;").Replace(">", "&gt;").Replace('"', "&quot;").Replace("'", "&apos;")
}

$payloadText = [Text.Encoding]::UTF8.GetString([Convert]::FromBase64String($Base64))
$payload = $payloadText | ConvertFrom-Json
$notifier = [Windows.UI.Notifications.ToastNotificationManager]::CreateToastNotifier($payload.aumid)

if ($RemoveTag -ne "") {
    [Windows.UI.Notifications.ToastNotificationManager]::History.Remove($RemoveTag, "dsh-notify-me", $payload.aumid)
    exit 0
}

$title = XmlEscape $payload.title
$body = XmlEscape $payload.body

$visual = '<visual><binding template="ToastGeneric"><text>' + $title + '</text><text>' + $body + '</text></binding></visual>'

# Every click is a background activation: Windows hands it to the COM server the
# AUMID's CustomActivator names (lib/win-toast-activator.ps1), buttons and body
# alike. The XML's activationType is not consulted when that server is found,
# and declaring "protocol" would leave the click to a dispatch the shell does not
# always perform for an unpackaged app (issues #41, #74).
$activationAttribute = ' activationType="background"'

# Windows 10 19041+ can tint one button green ("Success") and another red
# ("Critical"); older shells do not know the attribute, so those keep the plain
# buttons. The declaration order is reject first on purpose: the page approval
# card puts "reject" on the left, and a toast that put "approve" there trained
# the opposite click (issue #70).
$build = 0
try { $build = [Environment]::OSVersion.Version.Build } catch {}
$buttonStyles = $build -ge 19041

$actions = ""
$toastStyle = ""
if ($payload.approveToken) {
    $approveArgs = "dsh-notify-me://approve?token=" + $payload.approveToken
    $rejectArgs = "dsh-notify-me://reject?token=" + $payload.rejectToken
    $approveStyle = ""
    $rejectStyle = ""
    if ($buttonStyles) {
        $approveStyle = ' hint-buttonStyle="Success"'
        $rejectStyle = ' hint-buttonStyle="Critical"'
        $toastStyle = ' useButtonStyle="true"'
    }
    $actions = '<actions>'
    $actions += '<action content="' + (XmlEscape $payload.rejectText) + '"' + $activationAttribute + $rejectStyle + ' arguments="' + $rejectArgs + '"/>'
    $actions += '<action content="' + (XmlEscape $payload.approveText) + '"' + $activationAttribute + $approveStyle + ' arguments="' + $approveArgs + '"/>'
    $actions += '</actions>'
}

# Body click: the activator records the URI for the page, which raises the
# window through the host route (the only way that works on Windows) and
# switches to the session when there is one. dsh://open used to be the launch
# target with no session; it never raised a minimized or tray-hidden window
# (issue #40), and when the shell had not registered it every click opened the
# Store dialog instead (issue #54), so the click is only recorded.
if ($payload.session) {
    $launch = ' launch="dsh-notify-me://open?session=' + [Uri]::EscapeDataString($payload.session) + '"' + $activationAttribute
} else {
    $launch = ' launch="dsh-notify-me://open"' + $activationAttribute
}

# Two alerts have to outlive the platform's own few seconds: an unanswered
# approval, and any alert under the "never close" policy — the page channel used
# to hold those itself. The "reminder" scenario is the only toast shape Windows
# does not fold into Action Center after its short duration, so those stay on
# screen until the page withdraws them (issue #53). Reminder toasts loop their
# sound unless told not to, so the cue is pinned either way: silent while the
# plugin owns the audio, a single default chime when the platform does.
$scenario = ""
$audio = ""
if ($payload.approveToken -or $payload.persist) {
    $scenario = ' scenario="reminder"'
    if ($payload.sound) { $audio = '<audio loop="false"/>' } else { $audio = '<audio silent="true"/>' }
} elseif (-not $payload.sound) {
    $audio = '<audio silent="true"/>'
}

$xml = '<toast' + $toastStyle + $scenario + $launch + '>' + $visual + $actions + $audio + '</toast>'

$doc = New-Object Windows.Data.Xml.Dom.XmlDocument
$doc.LoadXml($xml)
$toast = [Windows.UI.Notifications.ToastNotification]::new($doc)
$toast.Group = "dsh-notify-me"
if ($payload.tag) { $toast.Tag = $payload.tag }
$notifier.Show($toast)

# On Windows 10 a fast exit can leave a sound but no banner (#109).
# Let the page handle clicks and dismissals while the sender stays alive.
if ($build -ge 10240 -and $build -lt 22000) {
    [Console]::Out.WriteLine("toast-posted")
    Start-Sleep -Milliseconds 1000
}
