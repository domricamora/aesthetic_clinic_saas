<x-mail::message :preheader="$preheader">
# {{ $heading }}

{{ $greeting }}

@foreach ($introLines as $line)
{{ $line }}

@endforeach
@if (count($details))
<x-mail::details :rows="$details" />

@endif
@isset($actionText)
<x-mail::button :url="$actionUrl">
{{ $actionText }}
</x-mail::button>

@endisset
@foreach ($after as $line)
{{ $line }}

@endforeach
{{ $salutation }}

@isset($actionText)
<x-slot:subcopy>
If the button does not work, copy this link into your browser: [{{ $displayableActionUrl }}]({{ $actionUrl }})
</x-slot:subcopy>
@endisset
</x-mail::message>
