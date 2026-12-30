---
title: QR code
description: An address or a short text that the camera of a phone reads.
order: 513
---

[A run on the phone](../../../examples/qr-code/basic.tsx)

Use it to bring an address to a different device. Show the address as text too: not each person has a second device at hand.

The code is dark on light in each look, also in a dark scheme, because many cameras need that. It has the empty space around it
that the standard asks for. It also works in server HTML.

## Choose the size

| Size | Width | Letters, at most |
| --- | --- | --- |
| `small` | 160 px | 180 |
| `medium` | 224 px | 450 |
| `large` | 320 px | 997 |

The numbers are for simple letters. Other letters, for example "ü", need more room. If the text is too long for the size, the
place says so. A short address is easier to read for each camera.

If you make the code smaller with a `className`, test it with a phone. A camera needs about 2 pixels for each square.

## Do not show a secret

A person behind the user can read the code with a camera too. For a login, use an address that works one time and for a short
time.

## Properties

`QrCode` also accepts the attributes of a `div`.

[QrCodeProps](../../../../packages/ui/src/components/qr-code.tsx#QrCodeProps)
