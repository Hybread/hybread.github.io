---
title: I just wanted wireless CarPlay
event: Toyota Vios GR
category: Fun
topic: Hardware
date: 2026-12-29
description: "I ended up pwning my car radio instead."
order: 3
---

![Pwned by Hybread](./overlay_pwned.jpg)

This wasn't initially a security project, instead it was because of a cable.

So my 2021 Toyota Vios GR has a built-in Garmin radio that does CarPlay through a USB-A port in the dash. My old iPhone used Lightning, and that single cable ran CarPlay for years without a second thought. Then I upgraded my phone. The newer generations of iPhones are made in USB-C, the cable no longer fits, and CarPlay was gone from my car with the crummy default interface and no cool Apple CarPlay UI.

Yes, I know before you say anything, they sell cables for that. BUT, for some reason the aftermarket cables are not stable and my connection keep getting disrupted.

But the radio has Wi-Fi. It has Bluetooth. It already does CarPlay over a wire. So why isn't it wireless? The menus had no answer, and I had a hunch that the feature was sitting in there, switched off. There was only one way to find out, and it was to ask the radio.

![The stock interface](./before.jpg)
*Before: how it left the factory.*

## Talking to a dashboard

A laptop and a car radio are both USB hosts. Plug one into the other and they politely ignore each other.

A USB-A to Ethernet adapter gets around that, as the radio runs Linux, and it already had a driver for my adapter. It brought up a network interface, gave itself an address, and that was it. My laptop and my dashboard were on the same network.

I pointed Nmap at it and scanned all 65,535 ports. Seven of them came back. No pairing, no prompt on the screen, and more importantly, no password!

## The door that almost opened

Before poking at seven services blindly, I went looking for the radio's own software. The update server hands out the complete firmware for this model, 506 MB, and it isn't encrypted. So I unpacked version 3.20 on my desk and started reading. My car runs 3.10, so everything I found on paper still had to be checked on the real thing.

SSH was one of the seven, so I looked at that first. This is the first line of the password file:

```
root::19188:
```

There is nothing between those two colons, and the root account has **no password**. What about the SSH settings?

```
PermitRootLogin yes
PermitEmptyPasswords yes
```

At this point I was already celebrating the shortest hack of my life. Press Enter and become root.

![My laptop wired to the radio, with SSH answering "Permission denied"](./SSH.png)

But it rejected my login. In a completely different file, loaded after everything else, somebody had added this:

```
SSHD_OPTS='-o "PasswordAuthentication no" ...
```

That was all that stands between a root account without a password and anybody with a cable, which someone at the factory apparently though of.

Back to enumerating :(

## Maybe later

One of those services had a bug which let me write a file as root without logging in, which is also where and how I got a root shell on my own car radio :D

What I WILL say:

- It needs the USB port, so somebody has to be sitting in the car and neither did I test if it works over Wi-Fi.
- I repeated it thrice and each time I took my access away first, then checked that I was really locked out.
- I didn't look at anything that has to do with driving and neither did any of my tools ever send a message to the car's internal network.

| | |
|---|---|
| Radio | Garmin LTDM20, in a 2021 Toyota Vios GR (Malaysia) |
| Chip | ST STA1295 "Accordo5", two ARM Cortex-A7 cores and a Cortex-M3 companion |
| System | Linux 4.9.8, Yocto, a Qt interface |
| Firmware | 3.10 |

## Which locks are only painted on

With root I could look at how the thing starts, and what checks what.

| Stage | What protects it |
|---|---|
| Update from a USB stick | A real signature |
| Companion chip firmware, bootloader, splash picture | A checksum, nothing else |
| Linux kernel | A checksum, and the bootloader is told not to verify |
| System partition | No check that I could find |
| The very first boot stage | I could not tell |

The front door, the one the maker uses, has a proper lock. Behind it, most of the doors only have a sign that says "please close".

## The logo that would not die

I wanted my own boot picture, simple as that. But somehow, it turned out to be a very stubborn part of the radio.

The Toyota logo came from more than one place. I replaced one and another one showed up. I replaced that, and the screen turned blue. At one point I wrote my picture 512 bytes too early, because of a block size that could never reach the right spot, and then checked my work with the same wrong number. 

And there was the time my car booted straight into a screen that said "Pwned by Hybread", and stayed there.

![Welcome to Hybread's Car](./splash_welcome.jpg)
*In the end it says what I wanted it to say.*

I kept the other screen as a signature. Three quick taps anywhere bring it up, and one more tap sends it away.

![Pwned by Hybread](./overlay_pwned.jpg)

![Demo](./demo.gif)
*Power on, then three taps.*

## And now for the spice

I had root on my own car radio. Of course I wasn't going to leave it looking like *that*.

![My interface](./after.jpg)
*After: same radio, same car.*

The whole interface is one 6.5 MB program with its pages packed inside as compressed text. I can't make a page bigger without breaking everything behind it. But the original pages come with generous comments. Strip those, pack the page again, and there's room for one tiny loader that pulls in my own pages from disk. The program keeps its exact size, down to the byte. If my page is missing or broken, the factory one is simply still there.

So now I have my own home page, FM page, contacts, album covers and lyrics that follow the song. The reversing camera and the original call screen always win. I still have to drive this thing.

And the safety warning at start-up? It's still there. It asks you to enjoy the ride and leave a five star rating, and the only button says **"Bruh"**.

## So, did I get wireless CarPlay?

Back to the thing I came for~

My hunch was right, the code is in there but it's just switched off. I also fixed two things that were in its way as I was turning on that function, but then the log told me the feature had never been licensed. I COULD try to break the license check, but I thought that attempting to make my OWN CarPlay was more fun!

An iPhone only trusts an accessory that can sign a challenge with a real Apple chip, and my radio already has one for CarPlay over the cable. My code hands it the challenge and passes the signature on. Nothing is copied out of it. This is the real log:

```
15:03:06  phone asks for the certificate, sending 608 bytes from the chip
15:03:07  challenge of 32 bytes given to the chip
15:03:07  chip signed, 64 bytes, sending
15:03:07  authentication by the chip: accepted by the phone
15:03:07  song received: "Can't Hold Us (feat. Ray Dalton)" in app "Spotify"
15:03:10  cover received: art_1.jpg, 600x600, 133813 bytes
```

The run before that one also got a yes from the phone, and then my program crashed, because the artist name had a "•" in it. All that cryptography, and I lost to a bullet point.

As of 29 December 2026, my iPhone accepts the radio for wireless CarPlay, joins its Wi-Fi by itself, pairs, and opens an encrypted connection. Then it asks for a newer Apple sign-in that I hadn't built yet.

I will update this page either way.

## If you build these things

- Don't leave a debugging door open in a product, and don't run it as root.
- Don't let one line in one file be the only thing between the world and a root account without a password.
- Sign what you boot, not only what you update.

## If you want to try this on your own car

Do it parked. Use your own car. Take a full backup before you change a single byte, because you will need it. Never touch anything that has to do with driving, and test the reversing camera after every change.

## Thanks

For the CarPlay part I learned a lot from [LIVI](https://github.com/f-io/LIVI) by Lasse Heitgres and [AllPlay](https://github.com/UnmetDecade/AllPlay), two open source receivers. The lyrics come from [LRCLIB](https://lrclib.net). No keys, files or licences from Apple, Garmin or Cinemo are published here.
