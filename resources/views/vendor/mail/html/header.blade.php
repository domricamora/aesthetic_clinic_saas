@props(['url', 'preheader' => null])
<tr>
<td class="header">
@if (filled($preheader))
<div class="preheader">{{ $preheader }}</div>
@endif
<a href="{{ $url }}">
<img src="{{ asset('media/brand/email-lockup.png') }}" class="logo" width="259" height="54" alt="{{ config('clinic.name') }}">
</a>
</td>
</tr>
