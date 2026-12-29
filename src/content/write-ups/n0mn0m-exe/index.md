---
title: N0mn0M.exe
event: Operation 0xCYNX
category: CTF
topic: Reverse
community: true
date: 2026-01-19
description: "Unpacking a multi-layer packed file encryptor. Solve written by @jeepee."
order: 8
---

> I made this challenge, but the solve below was written by [@jeepee](https://www.linkedin.com/in/jeremy-phang-kah-chun/), who solved it manually after the competition.

## Introduction

N0mn0M is a multi-layer reverse engineering challenge which involves multiple knowledge levels of packing. This includes UPX packing, custom UPX packing, and custom algorithmic packing of a binary.

The user will have to reverse the given binary and the packing methods it includes, to reveal the real encryptor binary which contains the encryption methods to decrypt the flag.

## Fixing the UPX header

Opening the binary in IDA, we can see there are 0 function imports in the binary and only a handful of functions which could indicate this is some kind of packer for a 2nd stage payload.

Opening it in hexedit, we can see there are signs of UPX packer. Notice the string MRG0, MRG1 and MRG!. This has been intentionally modified from the original header UPX0, UPX1 and UPX!. To undo this, just change the bytes back to UPX from MRG.

![Hex view showing the MRG strings](./01.png)

After that, upx should be able to unpack it successfully.

![UPX unpacking N0mn0M.exe](./02.png)

## Rebuilding the function table

Opening the new binary in IDA, the program seems to be making a lot of indirect function calls. It's using a1 and adding an offset to it to get the function.

![Indirect calls through a1](./03.png)

To extract the functions, set a breakpoint right at the call instruction and dump the values in rax to see the table of function pointers. 0x9d8a96f810 is the start of our table.

![Function pointers in the hex view](./04.png)

After manually reviewing each pointer, we can recreate the table as such:

| Offset | Function |
|---|---|
| `+0x0` | VirtualAllocEx |
| `+0x8` | WriteProcessMemory |
| `+0x10` | ReadProcessMemory |
| `+0x18` | CreateProcessW |
| `+0x20` | GetModuleFileNameW |
| `+0x28` | ResumeThread |
| `+0x30` | GetThreadContext |
| `+0x38` | SetThreadContext |
| `+0x40` | WaitForSingleObject |
| `+0x48` | CloseHandle |
| `+0x50` | TerminateProcess |
| `+0x58` | NtUnmapViewOfSection |
| `+0x60` | NtQueryInformationProcess |
| `+0x80` | Base address of the exe |

## Process hollowing

In IDA, I created a struct at a1 so that it's easier to see what functions are being called now. After reviewing the functions being called, it looks like it's doing Process Hollowing. It starts off by getting a path to itself and creating another process of itself in a suspended state before modifying the process memory with WriteProcessMemory().

![The same code with named functions](./05.png)

I set a breakpoint at ResumeThread and ran it until it reached the breakpoint. Then, go to Task Manager to find there's another N0mn0M process suspended.

![Suspended N0mn0M processes in Task Manager](./06.png)

Dumped the binary using pe-sieve.

![pe-sieve output](./07.png)

## The real encryptor

After clicking around the start function, we can find this function which is dynamically resolving Windows APIs.

![Function resolving Windows APIs](./08.png)

We can rename them so that it's easier to see.

![The same function with names](./09.png)

Next, after some more clicking, we will stumble on sub_14000BD3F which looks like the main logic area. Taking a look at the decompilation, sub_14000a600 looks like the nim strenc function which XOR decrypts strings at runtime using a randomly generated key.

![Call to sub_14000A600](./10.png)

We can write an IDA script to extract all the strings and decrypt them ourselves.

![Eight decrypted strings](./11.png)

After analyzing the program further, it's getting a list of all files in the directory, skipping files with the name "." and ".." and checking if the file has the ".M1r4g3" extension on them. If they do, then skip the file. Else, encrypt the file.

![The check before encrypting a file](./12.png)

## Decrypting the flag

Once again, we can let GPT do the heavy lifting and write a decryption script for it:

```python
from Crypto.Cipher import AES
import re

data = open("CYNX_data.txt.M1r4g3","rb").read()
iv_prefix, ct = data[:16], data[16:]
orig_len = 13002

def rol32(x,r): return ((x<<r)|(x>>(32-r))) & 0xFFFFFFFF

def xorshift(st):
    v1=st[3]
    v2=(st[0]^((st[0]<<11)&0xFFFFFFFF))&0xFFFFFFFF
    st[0],st[1],st[2]=st[1],st[2],v1
    v4=(v2>>8)^v2^v1^(v1>>19); v4&=0xFFFFFFFF; st[3]=v4
    t=((v4>>16)^v4)&0xFFFFFFFF; t=(73244475*t)&0xFFFFFFFF; t^=t>>16
    t=(944304983*t)&0xFFFFFFFF; t^=t>>16; return t&0x7FFFFFFF

def init_state(seed):
    seed&=0xFFFFFFFF
    st=[seed^0xF00DABCD, rol32(seed,16), (322376518-seed)&0xFFFFFFFF, (-1640531535*seed)&0xFFFFFFFF]
    for _ in range(19): xorshift(st)
    return st

def prng1_ks_and_seed(n):
    st=init_state(n); ks=bytearray(n)
    for i in range(n):
        ks[i]=xorshift(st)&0xFF
        st=init_state(xorshift(st))
    return bytes(ks), st[0]&0xFFFFFFFF

def lcg_next(s):
    s=(214013*s+2531011)&0xFFFFFFFF
    return s, (s>>16)&0x7FFF

ks1, seed = prng1_ks_and_seed(orig_len)
s=seed; r=[]
for _ in range(orig_len): s,v=lcg_next(s); r.append(v)
s,_=lcg_next(s)
key=[(lcg_next(s:=lcg_next(s)[0])[1]&0xFF)^0x26 for _ in range(32)]
iv =[ (lcg_next(s:=lcg_next(s)[0])[1]&0xFF)^0x37 for _ in range(16)]
key, iv = bytes(key), bytes(iv)

pt_padded = AES.new(key, AES.MODE_CBC, iv).decrypt(ct)
pad = pt_padded[-1]
pt1 = pt_padded[:-pad]
X = bytes(b ^ (r[i] & 0xFF) for i,b in enumerate(pt1))
pt = bytes(b ^ ks1[i] for i,b in enumerate(X))
print(re.search(rb"CYNX\{[^}]+\}", pt).group(0).decode())
```
