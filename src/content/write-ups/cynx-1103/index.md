---
title: CYNX 1103
event: Operation 0xCYNX
category: CTF
topic: Crypto
date: 2025-12-16
description: "Decoding Cicada 3301 style runes through Vigenere and shift ciphers."
order: 5
---

## Introduction

CYNX 1103 is a medium cryptography challenge which challenges the problem solving ability of players. The title is a direct flip of the famous `Cicada 3301` which is also a hint to the challenge itself. The player must identify the Gematria Primus encoded runes which include a Vigenere layer as well as a Shift-cipher layer to retrieve the keys needed to obtain the flag.

## Description

A simple note reads:

> "Do not mistake the butterfly for a moth" - 0xCipher

## First look

Connecting to the port, the user will be greeted with this interface:

![The vault menu under a butterfly made of sixes](./01.png)

If the user selects option 1-3, they will be given a block of encoded text:

![A block of runes](./02.png)

If the user attempts to reverse image search this block of text, they will be greeted with either a completely wrong answer or a slight red herring:

![Image search giving a wrong answer](./03.png)

AI however, will be able to solve the simpler parts of the key texts:

![An AI answer naming Anglo-Saxon runes](./04.png)

But still, Anglo-Saxon is still the wrong `runic` encoding. This encoding can work for the most part but will start giving wrong decoded texts for some other parts.

## Key 1: Gematria Primus

Regardless, the correct encoding for this is the Cicada 3301's Gematria Primus encoding. With that, the user can search for this specific tool that exists to decode the text:

![Gematria Primus translator showing the first key](./05.png)

`Key #1 = PLAIN`

## Key 2: Vigenere

For the 2nd wall of text, the encoding only works until right before the key:

![The second block of runes](./06.png)

![Translator output with a scrambled last line](./07.png)

What's going on?

Looking closer at the script itself, the user is able to see a frequent repeat of the text `DIVINE`:

```text
NOW IT GETS A LITTLE DIVINE
NOTHING DIVINE IS GIVEN FOR FREE
DIVINE LIFE IS SACRED
A FRAGMENT OF THE VNIVERSE
FINELY DECORATED AND SEEN
DIVINE SCILL IS THE OFFERING
CARVED IN TIME AND STRIFE
DIVINE HONED BY LOSS AND STRVGGLE
DIVINE SHAPED BY LIFE
DIVINE IT WILL TACE YOV SOMEWHERE
BEYOND THE SHADOW
BEYOND THE NIGHT
TO A PLACE OF BECOMING DIVINE
A DESTINATION THE BRIGHTEST
DIVINE

EAYIO: EAMCOEMFTHL
```

With this information, the user can assume that the key has been encrypted with Vigenere.

![A standard Vigenere decoder giving nonsense](./08.png)

Why isn't it working? Doing a little extra research, the player can find the needed information on [how the solved pages of the Liber Primus were solved](https://uncovering-cicada.fandom.com/wiki/How_the_solved_pages_of_the_Liber_Primus_were_solved):

![Wiki note about Vigenere with the key DIVINITY in runes](./09.png)

This tells us that a custom Vigenere encryption has taken place where the rune itself is encrypted with the word `DIVINE` (`ᛞᛁᚢᛁᚾᛖ`). To perform this decryption, the user will need to craft a custom Vigenere decryption script which uses the Gematria Primus index rune mapping instead of the standard A-Z:

![Running the custom Vigenere script](./10.png)

![Translator showing the second key](./11.png)

`Key #2 = VIGENERE`

## Key 3: Shift

Finally, for the 3rd key, we're provided with another wall of text which, this time, doesn't decode properly:

![Translator output for the third block](./12.png)

Looking closer, the user can see, similar to key #2, a common occurrence of the number `8`.

With this information, the user can conclude that it might be something like a simple Caesar Shift Cipher of 8. But again, it's a custom mapping of the shift, as the user will soon find out that copy pasting the decoded text does not work:

![A standard Caesar decoder giving nonsense](./13.png)

To achieve the proper decryption, the user again will have to craft a custom shift and decoding script to retrieve the actual values:

![Output of the custom shift script](./14.png)

`Key #3 = SHIFT`

## Claiming the flag

Now with the 3 keys obtained, the user can submit them into the program. In the following page, the user can also check whether their keys are valid or not:

![Submitting and checking keys](./15.png)

With the proper keys submitted, a 5th option will appear:

![A new Claim file option](./16.png)

Selecting that option will give us the following:

![A link with its punctuation removed](./17.png)

A Google Drive link, but it needs its punctuation put back. After fixing it, the user can head to the drive and find the following:

![A Drive folder holding one image](./18.png)

![A final letter written in runes](./19.png)

A final message from 0xCipher, and upon decoding it, the user will obtain the flag:

![The decoded flag](./20.png)

`Flag = CYNX{DIDYOVJVSTCRACCAPAGEOFTHELIBERPRIMVS}`

## What you'll learn

- The Gematria Primus encoding
- Scripting custom Vigenere and shift cipher decoding
