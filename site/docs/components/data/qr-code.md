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
| `fill` | Its place | 2,953 |

The numbers are for simple letters. Other letters, for example "ü", need more room. If the text is too long for the size, the
place says so. A short address is easier to read for each camera.

## Show much text for a photo

`fill` is for a program that reads a photo of the screen, for example a file in some codes. The three other sizes are for a
phone in the hand.

[Four codes for one photo](../../../examples/qr-code/fill.tsx)

With a list as `value`, the codes stand on one white ground, and each one has its own empty space. In a place where this space
would make the squares smaller, two codes share a part of it. `columns` is the number of codes in one line. Without it, they
make nearly a square. A narrow place has fewer in one line.

With only capital letters, numbers, spaces and the signs `$%*+-./:`, a code has room for up to 4,296 letters. The code repairs
less than the other sizes (level L), because larger squares help a photo more.

Each square has a whole number of pixels of the screen, so its edges are sharp. The rest of the place is empty space around the
code. So the code grows in steps when its place becomes wider. In server HTML, nobody
knows the place yet, so the edges become sharp when your application starts.

A square is never smaller than 2 px. A program needs about 3 pixels of the photo for each square. In a photo with 12 megapixels
of a complete screen that is 1920 px wide, a square of 2 px gets a little more than 3. For a wider screen, give each code more
room, or take the photo from a shorter distance.

If the place is too narrow, a text says so, because a person cannot see that a camera will fail. This is the room that one code
needs:

| Letters of this set | Width, at least |
| --- | --- |
| 1,000 | 194 px |
| 2,000 | 266 px |
| 3,000 | 314 px |
| 4,296 | 370 px |

One code is as high as it is wide. If all codes must be in view, limit the width of the element around them.

## Test a smaller code

If you make the code smaller with a `className`, test it with a phone.

## Do not show a secret

A person behind the user can read the code with a camera too. For a login, use an address that works one time and for a short
time.

## Properties

`QrCode` also accepts the attributes of a `div`.

[QrCodeProps](../../../../packages/ui/src/components/qr-code.tsx#QrCodeProps)
