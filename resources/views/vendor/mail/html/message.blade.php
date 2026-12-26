@props(['preheader' => null])
<x-mail::layout>
{{-- Header: the clinic's logo lockup --}}
<x-slot:header>
<x-mail::header :url="url('/')" :preheader="$preheader">
{{ config('clinic.name') }}
</x-mail::header>
</x-slot:header>

{{-- Body --}}
{!! $slot !!}

{{-- Subcopy --}}
@isset($subcopy)
<x-slot:subcopy>
<x-mail::subcopy>
{!! $subcopy !!}
</x-mail::subcopy>
</x-slot:subcopy>
@endisset

{{-- Footer: who sent it and how to reach the clinic --}}
<x-slot:footer>
<x-mail::footer>
**{{ config('clinic.name') }}**<br>
{{ config('clinic.contact.address') }}<br>
[{{ config('clinic.contact.phone') }}](tel:{{ preg_replace('/[^+0-9]/', '', (string) config('clinic.contact.phone')) }}) &nbsp;|&nbsp; [{{ config('clinic.contact.email') }}](mailto:{{ config('clinic.contact.email') }})

@foreach (array_filter((array) config('clinic.social')) as $network => $link)
[{{ ucfirst($network) }}]({{ $link }})@if (! $loop->last) &nbsp;|&nbsp; @endif
@endforeach
</x-mail::footer>
</x-slot:footer>
</x-mail::layout>
