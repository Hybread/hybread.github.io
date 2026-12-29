---
title: BOH Ransom
event: IBOH 2025
category: CTF
topic: Reverse
date: 2025-09-22
description: "Reversing Nim ransomware and emulating its virtual machine to recover the AES key."
order: 6
---

## Introduction

BOH Ransomware is a hard reversing challenge. The executable file provided to the user includes a malware-like trait which has anti-debugging code and anti-antivirus checks implemented into it to prevent dynamic analysis. To solve, the user will have to reverse engineer the provided 'ransomware' Windows executable, written in Nim.

By analyzing the code and embedded virtual machine, they can create a script to emulate the VM to execute bytecode stored inside `injector.bin` to retrieve the AES key. After obtaining the key, the user has to understand how the IV and ciphertext is stored inside the encrypted image, then the user can write a Python or Nim script to decrypt `MasterKey.png.BoH` using AES-CTR.

## Description

You return to your workstation after a long day out in BoH Cyber City. A note is attached which has the following:

> "Hey, I noticed you dropped your master key while you were out and I just so happened to pick it up. What timing! Anyways, if you want it back~~ how's $100,000 sound? ;)" - EvilBread

## First look

Downloading and unzipping the contents within the .zip file, we're greeted with these 3 files: a Windows .exe file, a binary file and a corrupted .png file.

![BlackShell.exe, injector.bin and MasterKey.png.BoH in a folder](./01.png)

If the user tries to run `BlackShell.exe`, they will be greeted with a malware-like message in their terminal:

![Red ransom message in a terminal](./02.png)

If the user heads back to the files, they will find out that the program itself is missing, as it is made to detect any form of antivirus software like Microsoft Defender, and if detected, it will self-wipe. Anyways, if analyzing the .png file and `injector.bin` respectively, the user can find these in any hex viewer.

![Hex view of the encrypted image](./03.png)

![Hex view of injector.bin](./04.png)

From the .png file hex viewer, the user can see that based on the file name and the contents, the image has been encrypted, along with a modified header signature `.BOH`. As well as the `injector.bin` with a `BREAD` header signature.

Based on how the bytes are written, an experienced user can assume that the binary file contains executable code for a custom virtual machine. Regardless, it is safe to say that the .exe program takes in code from `injector.bin` to encrypt `MasterKey.png`.

## Unpacking

Moving on, analyzing the .exe file in strings, the user will see this:

![Strings output showing UPX0, UPX1 and UPX!](./05.png)

In the first few strings of the binary, the user can identify that the .exe has been UPX-packed. UPX is a popular executable packer which compresses and shrinks the original bytes of the file.

With this, let's unpack the .exe:

![UPX unpacking BlackShell.exe](./06.png)

## Finding the real main

Decompiling this with a decompiler (I'll be using IDA here), the user will be greeted with the following:

![IDA pseudocode of the main wrapper](./07.png)

From here, we can see the wrapper for the 'main' of Nim programs. With some simple googling the user can quickly find that the real entry point is in `NimMainModule()`:

![IDA pseudocode of NimMainModule](./08.png)

Immediately, the user may find that the decompiled code has some extra text compared to standard decompilation. As the program was not originally written in C/C++, this is the decompiler's (IDA) best effort in converting the Nim code into C pseudocode. This adds some difficulty into static decompilation, but it's still readable regardless.

Here we can see functions in our decompiled code such as `executeProtocol`, `hideCursor` and `glitchBanner`, where aside from `executeProtocol`, the rest looks like functions that handled the .exe's decor. Let's jump into the function.

![Inside executeProtocol](./09.png)

Going deeper, we can find this part of the code:

![Calls to virtualSetup and deriveNeuralKeyPair](./10.png)

Here we can see two functions, `virtualSetup` and `deriveNeuralKeyPair`.

![Call to executeAlgorithmicEnigmaSystem](./11.png)

If we head deeper into the `igniteProtocol` function, we can find another function called `executeAlgorithmicEnigmaSystem`, a hint to the AES encryption.

## The virtual machine

If we head back to where the `virtualSetup` function resides and click it, we go into a new page of code:

![Inside virtualSetup](./12.png)

We're able to see two functions which are `executeShell` and `initMaskedShell`. Inside `executeShell`, we find a very messy VM bytecode map:

![Opcode handling inside executeShell](./13.png)

Going through it, we can piece it into an instruction map of the following:

| Opcode | What it does |
|---|---|
| `0xCA` | Adds AX and BX, subtracts DX from CX, XORs the results, and stores back into AX (also updates flags) |
| `0xFE` | Rotates AX left by the number of bits in BX (lowest 5 bits), and sets the carry flag depending on the result |
| `0xA7` | Multiplies CX by a golden-ratio constant (0x9E3779B1) and adds AX to it (TEA-style step) |
| `0xD3` | Concatenates all four registers, runs SHA-1, and stores the first 4 bytes of the digest into DX |
| `0x91` | Picks a memory index from AX modulo memory size, and XORs that byte with BX's low byte |
| `0x6C` | Computes a mix of all registers and conditionally advances the instruction pointer by 1 or 2 |
| `0xB2` | Scrambles registers: AX = (AX ⊕ 0xC3EF5D7A) + ROL5(BX), CX = (CX + DX) ⊕ 0xA5B4C3D2 |
| `0xE4` | If the trap flag is set, XORs BX with the magic constant 0xBADC0FFE |
| `0x7F` | Mixes AX and BX, then reduces BX modulo 65521 (largest 16-bit prime) |
| `0xFF` | Essentially a HALT instruction, marking the end of execution |

After all that, at the very end of the VM bytecode function, we can see a `finish` function, let's jump into it:

![Call to the finish function](./14.png)

![Inside the finish function](./15.png)

Here we can see one of Nim's hash library's generated functions which, in this case, is a function that computes a SHA256 seed into two buffers `v40` and `v41`.

With this, we can begin with emulating the custom virtual machine of the program. Here's a snippet for the first few opcodes of the VM:

```python
class VM:
    def __init__(self, mem_bytes):
        self.regs = [1, 2, 3, 4]
        self.mem = bytearray(mem_bytes)

    def runShell(self, opc):
        if opc == 0xCA:
            v4 = (self.regs[0] + self.regs[1]) & 0xFFFFFFFF
            v6 = (self.regs[2] - self.regs[3]) & 0xFFFFFFFF
            self.regs[0] = (v6 ^ v4) & 0xFFFFFFFF

        elif opc == 0xFE:
            r = self.regs[1] & 31
            self.regs[0] = rol32(self.regs[0], r)

        elif opc == 0xA7:
            self.regs[2] = (self.regs[0] - (0x9E3779B1 * (self.regs[2] & 0xFFFFFFFF))) & 0xFFFFFFFF

        elif opc == 0xD3:
            buf = b''.join(struct.pack("<I", r) for r in self.regs)
            dig = hashlib.sha1(buf).digest()
            self.regs[3] = struct.unpack("<I", dig[:4])[0]
```

## The hash functions

Outside of the VM bytecode map, in the `initMaskedShell` function, we can see the value `16777619` being constantly XOR'd with a bunch of bytes:

![Repeated use of the constant 16777619](./17.png)

At some point of the program, one may also see a constant value of `0x811c9dc5` being loaded into a register. With simple research and searching, we can identify this being the 32-bit hashing function called FNV1:

![Table of FNV parameters](./18.png)

We can implement this in Python as such:

```python
def fnv1(data):
    val = 0x811c9dc5
    for c in data:
        val = ((0x1000193 * val) ^ c) & 0xffffffff
    return val
```

Along with this, there's a custom Rolling Hash function which can be spotted:

![Rolling hash loop in IDA](./19.png)

This is also a 32-bit hashing function which we can implement in Python as such:

```python
def rol32(x, r):
    r &= 31
    return ((x << r) | (x >> (32 - r))) & 0xFFFFFFFF
```

## Deriving the AES key

Before we emulate the VM, we still need to find what the VM is actually deriving. So we'll need to find out how that AES key and IV is being derived, as well as the encryption mode.

First we'll head to the `deriveNeuralKeyPair` function to see what we can find:

![Call to deriveNeuralKeyPair](./20.png)

![Bytes being packed together](./21.png)

![More of deriveNeuralKeyPair](./22.png)

Again, it's very messy, but looking properly we can see four 32-bit registers being loaded first:

```c
v7  = *a1;    // a1[0]
v5  = a1[1];  // a1[1]
v10 = a1[2];  // a1[2]
v6  = a1[3];  // a1[3]
```

This is equivalent to AX, BX, CX, DX in the VM.

Then, there is an obvious long `_mm_unpacklo_epi64` which is packing a bunch of bytes and stored into `v30[5]` = v11.

![A 32-byte buffer being allocated](./23.png)

It then allocates 32 bytes into the buffer `v23` which tells us this is the AES key. After that, right below the AES key computation, we can see the IV being computed as well:

![The IV being computed](./24.png)

If we translate all this into readable pseudocode, we get this:

```c
uint8_t seed[16] = LE(a1[0]) || LE(a1[1]) || LE(a1[2]) || LE(a1[3]);
uint8_t key[32] = SHA256(seed);
uint8_t iv_full[32] = SHA256(key);
uint8_t iv[16] = iv_full[0..15];
```

From all this, we can figure out that by using the VM, we'll need to dump the final four 32-bit registers from the VM to retrieve the AES key.

By running the emulator, we're able to retrieve the following registers:

`0x3e7f6dfc`, `0xd1c183d4`, `0xc5d97911`, `0x64e1bde2`

To compute the AES key, we're able to utilize Python's hashlib library as such:

![Python script that hashes the registers into a key](./25.png)

![Script output with the key hidden](./26.png)

## Decrypting the image

Now what we're left with is the IV and ciphertext for AES-CTR decryption.

Heading back to the `executeAlgorithmicEnigmaSystem` function, we can see what is most likely the AES encryption function, which takes 3 input buffers as shown:

![The three input buffers](./29.png)

![The encryption loop](./30.png)

Here, within the function, with the help of the Nim module's source code, libraries and a debugger, we should be able to find out that the image is encrypted with AES-CTR.

Finally, scrolling a little bit more, we can see how the IV is being stored:

```c
*(_DWORD *)(v22 + 8) = 1213153838;        // 0x484F422E = .BOH ascii (header of png)
rawNewString(&v46, v23.m128i_i64[0] + 4);
...
add__66lack83hell_u396(&v47, v22 + 8, 4); // Appends 4 byte .BOH header into the .png
add__66lack83hell_u396(&v47, v43, v40);   // Appends IV into first 16 bytes (after .BOH) of the .png
add__66lack83hell_u396(&v47, v37, v16);   // Appends cipher text bytes into .png
```

Now that we know that the IV is stored as the first 16 bytes (after the .BOH signature) in the encrypted image, as well as the ciphertext, we can craft a final script to decrypt our `MasterKey.png` with the help of Python's Crypto library:

![Decryption script with the key hidden](./31.png)

After running the script, we're able to retrieve our flag:

![Script output showing a valid PNG signature](./32.png)

![The decrypted image with the flag hidden](./33.png)

## What you'll learn

- Unpacking UPX-packed executables
- Writing emulators for virtual machines
- The Nim language and its library usage
- Scripting in Nim or Python for cryptographic tasks
- Fowler-Noll-Vo (FNV) and Rolling Hash functions
- AES-CTR mode and its encryption method
