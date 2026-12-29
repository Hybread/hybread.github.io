---
title: Celestial Gatekeeper
event: IBOH 2025
category: CTF
topic: Reverse
date: 2025-10-22
description: "Reversing a 32-bit crackme that hides 64-bit code with Heaven's Gate."
order: 8
---

## Introduction

Celestial Gatekeeper is a hard reversing challenge which involves a 32-bit crackme executable which implements x64-bit code utilizing the Heaven's Gate technique (WoW64). The user must go through the weird looking decompiled code, identify the Heaven's Gate calls, which they can then find each function's real instructions dynamically.

## Description

> Have you ever seen or heard of a biblically accurate angel? They say it can take up multiple forms, sometimes appearing large, small, unique or even terrifying than what we're used to hearing...

## First look

Download the given .exe named `gate.exe`. If we run the file command on the executable, we can see that it's a Windows x86 (32-bit) executable file:

![Output of the file command](./01.png)

Running the executable opens the terminal which displays a standard 'prompting' program:

![An angel in ASCII art asking for a name](./02.png)

The program seems to ask for a name? And after we input a dummy input, we get an error message:

![The program rejecting a short name](./03.png)

Now we know that it behaves similarly to a standard 'crackme' program.

## Removing the debugger check

We'll hop on IDA for static analysis and radare2 for dynamic debugging. Let's see if we can dig anything up on IDA first:

![Anti-debugging checks in IDA](./04.png)

As soon as we enter the main function, we're able to see a very basic anti-debugging function. We can bypass this by simply patching each `eax` value check from 1 to 0 in r2 as such:

![Patching three instructions in radare2](./05.png)

Save the patched version, and we go back to IDA to confirm the patched instruction:

![The patched instruction in IDA](./06.png)

Now that we've confirmed the debugger check is gone, we can continue with our static analysis before going into dynamic debugging.

## Reading main

The first part of the main function of the program's code looks normal:

![IDA failing to analyse a function](./07.png)

But it soon becomes weird. Here if we look closely, on the first real function call, we see that IDA is bugging out with a failed analysis, followed by a bunch of nonsense instructions. What's going on?

Let's analyze in orderly fashion starting by going back to the main function. First, we can see that the program checks for the user input:

```c
if ( &v27[strlen(&v26)] - v27 == 34 )
{
    for ( i = 0; i < 0x22; ++i )
        *((_BYTE *)&v28 + i) = (2 * v27[i - 1]) ^ ((2 * v27[i - 1]) ^ ((unsigned __int8)v27[i - 1] >> 1)) & 0x55;
```

We see that this checks whether the user input is exactly 34 bytes long, meaning we'll need to look out for a string of 34 characters. After that, it performs some sort of mathematical operation, and by simply looking at it, we can derive that it's a bit-twiddling operation which looks a little something like this:

```c
(2 * x) ^ ((2 * x) ^ (x >> 1)) & 0x55
```

We can rewrite it in high-level C like this:

```c
static uint8_t bitTwiddle(uint8_t x) {
    uint8_t a = (uint8_t)(2u * (uint32_t)x);
    uint8_t b = (uint8_t)(a ^ (x >> 1));
    return (uint8_t)(a ^ (b & 0x55u));
}
```

## Heaven's Gate

![The loop that follows the bit twiddling](./09.png)

Right after that, we have this algorithm that's implemented after the bit twiddling. What this does is first declaring the loop index to start on the last element defined by `v13 = 33;`, then calling the function we saw earlier `sub_B61130` to perform some sort of instruction, but what does it do? Let's inspect it:

![A far return into 64-bit mode](./10.png)

We can clearly see that `33h or 0x33` is being pushed into the stack, calls the next instruction, then it adjusts the return address on the stack to skip 5 bytes of call instruction when returning to set up the `retf` call. The far return then pops both the return address and the segment selector (0x33) from the stack, loading CS with 0x33 which switches the CPU to 64-bit mode. This helps us identify that we're dealing with a Heaven's Gate transition.

So what's going on in the 64-bit code? Well there's many ways to view it, but we'll be doing this in our trusty radare2. To do so we'll simply load the patched executable with r2 with the following command: `r2 -AAA gate.exe`

We'll first seek out the address of the segment where this function is called based on our IDA which will be at `0xB91490`:

![The segment in IDA](./11.png)

![The same segment in radare2](./12.png)

Following the program flow, we see a call to `0xB91130` which matches the IDA function call. Let's follow the call to the function and see what we're dealing with:

![The function shown as 32-bit code](./13.png)

After seeking the address of the function, we dump 50 lines of instructions and we're able to see the Heaven's Gate transition. Again, due to the executable being loaded in 32-bit initially, we're seeing a bunch of instructions that don't make sense. Let's change it to 64-bit mode to see the real instructions:

![The function shown as 64-bit code](./14.png)

Now we have the actual instructions and we're able to interpret what's going on.

## The random number generator

This function is essentially a cross-mode LFSR (Linear-feedback Shift Register) where the instruction `mov rax, [rbx]` loads a 64-bit LFSR state from memory at address `0xBAF090` into the rax register. Then, it shifts the state right to extract bits 63, 62, 60, 59, XORs them together, and masks to 1 bit. The state is then shifted again to the left by one bit through `shl rax, 1`, and the feedback bit is inserted at the least significant bit, and then the new state is written back through the rbx register.

To reverse this function, we'll be required to hunt down the LFSR state's value, shown to be a `str`. To do this we just need to dump the value from the address, and we can do that by using this command `pxq @ 0xbaf090`, and we get our state's seed:

![Memory dump holding the seed](./15.png)

And there we have the 64-bit integer of `0x7F3A1C9E5B2D4F61` which acts as the state seed for the LFSR which maintains the pseudo-random index generation.

Now that we have the full LFSR function, we can interpret it in high-level C code such as the following:

```c
uint8_t lfsr() {
    static uint64_t state = 0x7F3A1C9E5B2D4F61ULL;
    uint64_t fb = ((state >> 63) ^ (state >> 62) ^ (state >> 60) ^ (state >> 59)) & 1;
    state = (state << 1) | fb;
    return (uint8_t)state;
}
```

## The shuffle

Now we know that function `sub_B91130` is a pseudo-random seed generator, we can map out the entire mathematical operation carried out by the program:

| Code | Meaning |
|---|---|
| `v13 = 33;` | The loop index starts at 33 (last element in the username array) |
| `v15 = sub_601130(v19);` | LFSR seed generation |
| `v16 = v15 % ((int)&v32 + v13 + v23.HighPart);` | The result of the seed is taken mod (i+1), which selects a random index from 0 to i |
| `--v13;` | The loop counts downward from 33 to 0, a Fisher-Yates shuffling algorithm |
| `*v14 = *((_BYTE *)&v32 + v16);` | Swap step: moves one element |
| `*((_BYTE *)&v32 + v16) = v25;` | Completes the swap of bytes i and j |
| `while (v13 >= 0);` | Loop until all positions are shuffled |

And now we can replicate the function in high-level C as such:

```c
for (int i = 33; i >= 0; --i) {
    uint8_t r = lfsr();    // sub_601130
    int j = r % (i + 1);
    uint8_t tmp = arr[i];
    arr[i] = arr[j];
    arr[j] = tmp;
}
```

## The hash

Going back to IDA, we see the next function call to `sub_B910A0` and clicking into it also shows the same JUMPOUT error. We're also able to see another Heaven's Gate transition for that specific function:

![Another Heaven's Gate transition](./18.png)

But wait, in the segment itself, after the function is called, there's ANOTHER Heaven's Gate transition hidden in plain sight.

![A third transition inside the segment](./19.png)

Let's analyze this in r2 and see what's going on in this segment:

![The segment in radare2](./20.png)

Seeking the address of the segment `0xB914E2`, we're able to see the same function call of `sub_B910A0` in IDA, followed by a Heaven's Gate transition. We'll investigate this transition after we analyze the function `0xb910a0` first:

![The start of the hash function](./21.png)

As seen in IDA, it's another Heaven's Gate transition but we can see a key of some sort with the value `0xcacabeef` being loaded in the eax register in the beginning. Let's expand it to see the full function:

![The full hash function](./22.png)

From what we can analyze from the instructions, it's a custom hashing and xor-shifting function with uint32_t seeds `0xCACABEEF` and `0x1337CAFE`, then carries out XORs to diffuse bits of the user input.

So mathematically, it should look like this:

```c
uint32_t h = 0xCACABEEF;
h ^= (c << 24);
h ^= ((h >> 7) ^ (h << 5));
h ^= ((h << 13) ^ (h >> 11));
h = (h * 0x1337CAFE) ^ (h >> 17);
h ^= ((h << 3) + c);
*[edi] = h;
```

And converting it to high-level C would look like this:

```c
static uint32_t map_byte(uint8_t input) {
    uint32_t eax = 0xcacabeefu;
    uint32_t ecx = (uint32_t)input;
    uint32_t edx, ebx;

    edx = ecx << 24;
    eax ^= edx;

    edx = eax >> 7;
    ebx = eax << 5;
    edx ^= ebx;
    eax ^= edx;

    edx = eax << 13;
    ebx = eax >> 11;
    edx ^= ebx;
    eax ^= edx;

    edx = eax >> 17;
    uint64_t tmp = (uint64_t)eax * 0x1337CAFEULL;
    eax = (uint32_t)tmp;
    eax ^= edx;

    edx = eax << 3;
    edx += ecx;
    eax ^= edx;

    return eax;
}
```

## The final comparison

Now we know what this function does, we can go back and analyze the Heaven's Gate transition that's happening in the segment itself.

![The comparison code](./24.png)

From what we can see, this gate essentially compares two arrays (expected and input) of 32-bit hashes using a byte-wise comparison, and we can see an array being loaded into the edx register at `0x00b91514`. It then compares 136 bytes, byte by byte (it shows 100 bytes now but I changed the program, just too lazy to fix this writeup). Similarly to how we dumped the values of the LFSR state seed, we can do the same with this array `0xbaf008`:

![Memory dump of the expected hashes](./25.png)

We can see more than 34 chunks of uint32_t values dumping 200 with pxw, but since the program is only comparing the first 136 bytes, we can just take the first 34 chunks as our to-be computed values.

## Solve script

Now that we have everything, we can craft our full solve script in C:

```c
#include <stdio.h>
#include <stdint.h>
#include <string.h>
#include <stdlib.h>
#define USERNAME_LEN 34
#define MASK64 ((uint64_t)0xFFFFFFFFFFFFFFFFULL)

// dumped expected array
static const uint32_t USERNAME[USERNAME_LEN] = {
    0xc5665baf,    0x4e6458b3,    0x1146b41e,    0x9931a0cf,    0x8a13b779,
    0xb4072c9b,    0x8d938bb1,    0xa8d6c3c7,    0x1146b41e,    0x9d4b68c9,
    0xea172d72,    0x965538a7,    0x2b37a4a1,    0x965538a7,    0xbe9de767,
    0xc5665baf,    0x58832448,    0xe983dd00,    0xb4072c9b,    0x965538a7,
    0xb96eab6d,    0xb4072c9b,    0x578b5381,    0x1146b41e,    0x13733bbb,
    0x1146b41e,    0xe6d6d74d,    0xf766b52c,    0x8a13b779,    0x8a13b779,
    0x16d2c4b5,    0xe6d6d74d,    0xea172d72,    0x1146b41e
};

static const uint64_t stateSeed = 0x7F3A1C9E5B2D4F61ULL;

// custom hash map
static uint32_t hash(uint8_t input) {
    uint32_t eax = 0xcacabeefu;
    uint32_t ecx = (uint32_t)input;
    uint32_t edx, ebx;
    /* h ^= (c << 24) */
    edx = ecx << 24;
    eax ^= edx;
    /* h ^= ((h >> 7) ^ (h << 5)) */
    edx = eax >> 7;
    ebx = eax << 5;
    edx ^= ebx;
    eax ^= edx;
    /* h ^= ((h << 13) ^ (h >> 11)) */
    edx = eax << 13;
    ebx = eax >> 11;
    edx ^= ebx;
    eax ^= edx;
    /* h = (h * 0x1337CAFE) ^ (h >> 17) */
    edx = eax >> 17;
    {
        uint64_t tmp = (uint64_t)eax * 0x1337CAFEULL;
        eax = (uint32_t)tmp;
    }
    eax ^= edx;
    /* h ^= ((h << 3) + c) */
    edx = (eax << 3) + ecx;
    eax ^= edx;
    return eax;
}

// per byte transformation (bit twiddling)
static uint8_t bitTwiddle(uint8_t x) {
    uint8_t a = (uint8_t)(2u * (uint32_t)x);
    uint8_t b = (uint8_t)(a ^ (x >> 1));
    return (uint8_t)(a ^ (b & 0x55u));
}

static uint8_t inversePerByte[256];

static int inverseTwiddle = 0;

static void inverseByte(void) {
    uint8_t seen[256] = {0};
    for (int x = 0; x < 256; ++x) {
        uint8_t y = bitTwiddle((uint8_t)x);
        inversePerByte[y] = (uint8_t)x;
        seen[y] = 1;
    }
    for (int y = 0; y < 256; ++y) {
        if (!seen[y]) {
            fprintf(stderr, "bitTwiddle is not bijective at y=%d\n", y);
            exit(1);
        }
    }
    inverseTwiddle = 1;
}

// brute force map byte
static uint8_t reverseMap(uint32_t w) {
    for (int b = 0; b < 256; ++b) {
        if (hash((uint8_t)b) == w) return (uint8_t)b;
    }
    fprintf(stderr, "ERROR: No byte maps to 0x%08x — aborting\n", w);
    exit(1);
}

// LFSR
static uint64_t rng;

static uint8_t lfsr(void) {
    uint64_t s = rng;
    uint64_t fb = ((s >> 63) ^ (s >> 62) ^ (s >> 60) ^ (s >> 59)) & 1ULL;
    s = ((s << 1) | fb) & MASK64;
    rng = s;
    return (uint8_t)(s & 0xFFu);
}

// Replicate the fisher-yates shuffle
static void shuffle(uint8_t js[USERNAME_LEN]) {
    for (int i = USERNAME_LEN - 1; i >= 0; --i) {
        uint8_t r = lfsr();
        js[i] = (uint8_t)(r % (i + 1));
    }
}

// Reverse Fisher-yates
static void unshuffle(uint8_t a[USERNAME_LEN], const uint8_t js[USERNAME_LEN]) {
    for (int i = 0; i < USERNAME_LEN; ++i) {
        int j = js[i];
        uint8_t tmp = a[i];
        a[i] = a[j];
        a[j] = tmp;
    }
}

int main(void) {
    // build inverse of twiddling
    if (!inverseTwiddle) inverseByte();
    // inverse map byte
    uint8_t inversedMap[USERNAME_LEN];
    for (int i = 0; i < USERNAME_LEN; ++i) {
        inversedMap[i] = reverseMap(USERNAME[i]);
    }
    // set seed according to exe
    rng = stateSeed;
    // generate the same seed from Fisher-yates
    uint8_t js[USERNAME_LEN];
    shuffle(js);
    // unshuffle Fisher-yates
    uint8_t transformed[USERNAME_LEN];
    memcpy(transformed, inversedMap, USERNAME_LEN);
    unshuffle(transformed, js);
    // Bit twiddling
    uint8_t original[USERNAME_LEN + 1];
    for (int i = 0; i < USERNAME_LEN; ++i) {
        original[i] = inversePerByte[transformed[i]];
    }
    original[USERNAME_LEN] = '\0';
    printf("Recovered %d bytes:\n", USERNAME_LEN);
    printf("Hex: ");
    for (int i = 0; i < USERNAME_LEN; ++i) printf("%02x ", (uint8_t)original[i]);
    printf("\nString: ");
    for (int i = 0; i < USERNAME_LEN; ++i) {
        unsigned char c = (unsigned char)original[i];
        putchar((c >= 32 && c <= 126) ? c : '.');
    }
    printf("\n");
    return 0;
}
```

Running this script, we get our flag:

![The recovered flag](./26.png)

Double confirm by entering it into the program:

![The gates opening](./27.png)

`Flag = BOH25{h0w_w45_Th3_p4tH_7o_h34v3n?}`

## What you'll learn

- Bypassing basic anti-debugging and anti-decompiling techniques
- The Heaven's Gate technique and CPU mode switching
- Getting past Heaven's Gate x32/x64 polyglot code with dynamic debugging
