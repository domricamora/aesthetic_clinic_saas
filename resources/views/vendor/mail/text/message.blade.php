@props(['preheader' => null])
<x-mail::layout>
<x-slot:header>
<x-mail::header :url="url('/')">
{{ config('clinic.name') }}
</x-mail::header>
</x-slot:header>

{{ $slot }}

@isset($subcopy)
<x-slot:subcopy>
<x-mail::subcopy>
{{ $subcopy }}
</x-mail::subcopy>
</x-slot:subcopy>
@endisset

<x-slot:footer>
<x-mail::footer>
{{ config('clinic.name') }}, {{ config('clinic.contact.address') }}
{{ config('clinic.contact.phone') }} | {{ config('clinic.contact.email') }}
</x-mail::footer>
</x-slot:footer>
</x-mail::layout>
