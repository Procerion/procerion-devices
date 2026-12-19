# Catalog format 3

The catalog describes manufacturers, the buses devices connect through, and the devices.
A device hangs below another when they have a port on the same bus with roles the bus links:

```
750-8212 PFC200        ports: wago-kbus/head, modbus-tcp/client
  ├─ 750-400 2 DI      ports: wago-kbus/module        (wago-kbus: head → module)
  └─ 750-362 coupler   ports: modbus-tcp/server, wago-kbus/head   (modbus-tcp: client → server)
       └─ 750-400 2 DI (the same module fits every head with a K-bus)

An EtherCAT coupler (ethercat/slave) only fits below a device with ethercat/master.
```

## Layout

```
catalog.toml                              format, version, SHA-256 of every file
buses/<bus>.toml                          one bus
vendors/<vendor>/vendor.toml              the manufacturer
vendors/<vendor>/devices/<article>.toml   one device
vendors/<vendor>/drawings/<article>.svg   its drawing (optional)
```

Studio reads only the files listed in `catalog.toml` and rejects the whole catalog if a listed
file is missing or has another SHA-256, if `format` is not one it knows, or if a path is not
one of the above. Bus and manufacturer ids are lowercase letters, digits and `-`
(`wago-kbus`, `phoenix-contact`). Articles are the manufacturer's article or order number:
letters, digits, `-` and `.` (`750-466`, `2688310`, `1315170000`).

Limits: at most 4000 files, 1 MiB per file (Studio before 0.999.220: 64 KiB).

## catalog.toml

```toml
format = 3
version = "3.0.0"

[[file]]
path = "vendors/wago/devices/750-466.toml"
sha256 = "…"
```

## vendors/<vendor>/vendor.toml

```toml
id = "wago"          # the folder name
name = "WAGO"
```

## buses/<bus>.toml

| Key | Required | Meaning |
|-----|----------|---------|
| `id` | yes | The file name |
| `name` | yes | Shown in Studio |
| `kind` | yes | `backplane` (modules next to a head), `fieldbus` or `network` |
| `vendor` | no | The manufacturer of a proprietary bus |
| `layout` | no | How the modules' data lie in the process image. Studio knows `wago-750`: word modules first in slot order, then the digital bits packed. `beckhoff-bk` (behind a BK11x0, default complex mapping with word alignment): a status/control word, then the non-digital terminals in slot order with a control/status byte, an alignment byte and the 16-bit value per channel, then the digital bits packed; Studio computes it from F2 (EtherCAT) on |
| `[[link]]` | yes | `upstream` and `downstream`: the roles that connect (`head` → `module`, `client` → `server`, `master` → `slave`) |
| `[description]` | no | `nb`, `en`, `de`, `fr` |

## vendors/<vendor>/devices/<article>.toml

| Key | Required | Meaning |
|-----|----------|---------|
| `article` | yes | The file name |
| `name` | yes | Short name shown in Studio |
| `category` | yes | `controller`, `coupler`, `io-module`, `gateway` or `device` |
| `[[port]]` | no | `bus` and `role`: a place on a bus in `buses/`, with a role that bus links |
| `[process]` | I/O modules | The process image, see below; only I/O modules have one |
| `max_modules` | no | The most modules a controller or coupler takes on its backplane |
| `note` | no | Shown on the module's rows in the device overview |
| `source` | no | The public document the facts come from |
| `[block]` | no | The Procerion block for a complex module |
| `[description]` | no | `nb`, `en`, `de`, `fr`: one or two sentences |

`[process]`:

| Key | Meaning |
|-----|---------|
| `kind` | `digital`, `analog` or `bytes` |
| `inputs`, `outputs` | Digital and analog: channels (bits or words), 0–64 |
| `diagnostics` | Digital outputs whose input bits are diagnostics (default false) |
| `input_bytes`, `output_bytes` | Bytes: the complex module's areas, 0–256 |

`[block]`:

| Key | Meaning |
|-----|---------|
| `fb` | Function block type, an IEC identifier (`FB_MPBUS`) |
| `library` | Procerion library name, lowercase letters, digits and `-` (`wago-mpbus`) |
| `inputs` | Extra inputs in the generated call: empty, or `, Name := VALUE` repeated, where VALUE is `TRUE`, `FALSE` or a whole number |

Studio generates `Name(Inputs := Name_In, Outputs := Name_Out<inputs>);` from it.

## vendors/<vendor>/drawings/<article>.svg

The device seen from the front. Studio draws it itself; nothing is fetched or executed.

| Accepted | |
|----------|--|
| Elements | `svg` (the root, with `viewBox`), `g`, `defs`, `use` (`href="#id"` in the same file), `rect`, `circle`, `ellipse`, `line`, `polyline`, `polygon`, `path`, `text` (plain text), `linearGradient` with `stop`, `title`, `desc`, `metadata` |
| Paths | `M L H V C S Q T Z`, absolute and relative; no arcs (`A`) |
| Paint | `fill`, `stroke`: `#rgb`, `#rrggbb`, `black`, `white`, `none`, `url(#gradient)` |
| Other | `stroke-width`, `font-size`, `font-weight`, `text-anchor`, `transform` (`matrix`, `translate`, `scale`, `rotate`, `skewX`, `skewY`); as attributes or in `style` |
| Gradients | `x1 y1 x2 y2`, `gradientUnits`; no `gradientTransform` or `href` |

Other attributes are ignored, and so is text outside `text`, as in a browser. Any other
element (`script`, `image`, `foreignObject`, …), a `DOCTYPE`, or a value that does not
read makes Studio fall back to its own drawing. Text smaller than 6 screen points is left out.
Limits: 4000 elements, `use` 8 deep, view box at most 1000 × 1000.

**Real size.** A root `width` in millimetres (`width="12mm"`) makes the drawing real size,
one unit per millimetre. Studio then gives the module its housing's width in the rack and
puts it against its neighbour. If the view box starts left of 0, x from 0 is the housing and
what lies left of 0 (the latches) is drawn over the module before it:

```xml
<svg xmlns="http://www.w3.org/2000/svg" width="14.8mm" height="100mm" viewBox="-2.8 0 14.8 100">
  <!-- housing from x = 0 to 12, latches from -2.8 to 0 -->
</svg>
```

Standard drawings: I/O modules at real size, 12 × 100 mm, in the colour of their kind
(digital input yellow, digital output red, analog input green, analog output blue, complex
purple) with one LED per channel and the terminal rows; controllers and couplers 88 × 144
without a unit. `vendors/wago/drawings/750-652.svg` is a full drawing with latches,
gradients and `use`.

## Format 3: talking to a device

Format 3 keeps everything in format 2 and adds how Procerion talks to a device: what a scan
recognises it by, what its bus driver needs, its channels or points, and how its state becomes
quality. Studio reads format 2 and 3 catalogs and refuses these keys in a format 2 catalog. The
architecture is in Procerion's `docs/FELTBUSS-OG-ENHETSPAKKER.md`.

| Key | Meaning |
|-----|---------|
| `[identity.<protocol>]` | What a scan recognises the device by: text or whole numbers, at most 16 keys. EtherCAT `vendor_id`, `product_code` (and `revision`); PROFINET `vendor_id`, `device_id` (from the GSDML, what DCP answers with); EtherNet/IP `vendor_id`, `device_type`, `product_code`; BACnet `vendor_id`, `model_name`; Modbus a fingerprint such as a module list register |
| `[communication.<protocol>]` | What the bus driver needs to talk to the device (a coupler's register map, watchdog, module list, start-up parameters). Studio passes it on unread |
| `[[channel]]` | A module's channels in the model every protocol shares, see below |
| `[[point]]` | A field device's points (a heat pump's registers, a BACnet object), same keys as a channel with `count` 1 |
| `[diagnostics.<protocol>]` | How the device's state becomes quality and status, for the driver |

`<protocol>` is a lowercase name: `modbus`, `ethercat`, `ethernetip`, `bacnet` …

`[[channel]]` and `[[point]]`:

| Key | Required | Meaning |
|-----|----------|---------|
| `name` | yes | An IEC identifier; a channel may number itself with `{n}` (`DI{n}` → DI1 … DI8) |
| `count` | no | Channels of the same kind, 1–256 (default 1; a point is always 1) |
| `direction` | yes | `input`, `output` or `inout`, seen from the controller |
| `type` | yes | The IEC type the program sees: `BOOL`, `INT`, `REAL`, … `STRING` or `ARRAY OF BYTE` |
| `unit` | no | For example `°C`, at most 16 characters |
| `scale`, `offset` | no | Raw value × scale + offset is the value the program sees |
| `[description]` | no | `nb`, `en`, `de`, `fr` |
| `[<channel or point>.<protocol>]` | no | The driver's own fields (`[channel.ethercat]` `pdo`, `entry`; `[point.modbus]` `function`, `address`, `format`) |

```toml
[[point]]
name = "SupplyTemp"
direction = "input"
type = "REAL"
unit = "°C"
scale = 0.1
[point.modbus]
function = "input"     # coil, discrete, input, holding
address = 5
format = "int16"       # bool, int16, uint16, int32, uint32, float32
```

A field device with points and a `modbus-tcp` port is run by the Procerion runtime itself
(v0.52.0): Studio lays the points out in the device's address area and the runtime reads and
writes them. Further keys of `[point.modbus]`:

| Key | Meaning |
|-----|---------|
| `word_order` | `big` (default, high word first) or `little`, for 32-bit formats |
| `bit` | 0–15: a BOOL input that is one bit of an `input` or `holding` register |

Outputs (`output`, or the output half of `inout`) go to `coil` or `holding` registers. The
device-wide settings go in `[communication.modbus]`:

| Key | Meaning |
|-----|---------|
| `max_registers` | At most this many registers in one read, 1–120 (default 120) |
| `max_gap` | Unused registers a read may span to join two points (default 0) |
| `word_order` | Default word order of the points |
| `write_multiple` | `true`: write holding registers with function 16 also for one register |

### BACnet/IP devices

A device with points and a `bacnet-ip` port is run by the Procerion runtime itself (v0.55.0) as
a BACnet/IP client. Each point names a BACnet object:

```toml
[[point]]
name = "RoomTemp"
direction = "input"
type = "REAL"
unit = "°C"
[point.bacnet]
object = "analog-input"   # analog-/binary-/multi-state- input, output, value; accumulator,
instance = 1              # integer-value, large-analog-value, positive-integer-value (or the number)
```

Further keys of `[point.bacnet]`: `property` (default `present-value`; another property by name
or number), `index` (array index), `priority` (1–16, an output's write priority instead of the
device's) and `value` (`real`, `double`, `unsigned`, `signed`, `enumerated`, `boolean`: how an
output is written when not as the object type's present value). The present value of an
analog-, binary- or multi-state input is not written. Inputs are read with ReadPropertyMultiple,
outputs written with WriteProperty when the program's value changes. `[communication.bacnet]`
may give `priority` (default 16), `on_stop` (`hold` or `relinquish`) and `max_objects` (properties
per request, 1–64, default 20), `cov` (`true`: subscribe to the inputs' changes, runtime
v0.56.0) and `cov_lifetime` (seconds, 30–86400, default 300); the device instance, address and
router are set in the project. A point with `property = "status-flags"` and type BYTE gives
in-alarm, fault, overridden and out-of-service as bits 0–3.

`[identity.bacnet]` has `vendor_id` (the number I-Am answers with) and `model_name` (the device
object's model-name, compared without regard to case); Studio recognises the device by both in
its Who-Is table (Studio 0.999.234). A vendor ID alone names a maker, not a device.
Studio writes these tables from an imported EDE file ("Export to the device catalog …").

### EtherNet/IP adapters

A device with an `ethernet-ip` port is run by the Procerion runtime itself (v0.57.0) as an
EtherNet/IP scanner: one class 1 connection (Forward_Open) to its assemblies, the input assembly
from the device's input offset in the process image, the output assembly from its output offset.

```toml
[communication.ethernetip]
rpi_ms = 10                                # 1–10000
input = { instance = 100, size = 12 }      # T→O, at most 505 bytes, without the run/idle header
output = { instance = 150, size = 4 }      # O→T; size 0: input only, instance = heartbeat
config = { instance = 151, data = "" }     # configuration data in hex, at most 400 bytes
run_idle_output = true                     # default true
run_idle_input = false                     # default false
multiplier = 2                             # timeout = RPI × (4 << multiplier)
priority = "scheduled"                     # low, high, scheduled, urgent
```

The project's settings for a device override these keys. `key` (`vendor_id`, `device_type`,
`product_code`, `major`, `minor`, `compatible`) is the electronic key the adapter checks; it is
usually set in the project from a ListIdentity answer or an EDS file. A config `instance` of 0 means
no configuration segment in the path (input-only and listen-only connections, runtime v0.58.0).
`[identity.ethernetip]` has `vendor_id`, `device_type` and `product_code` as ListIdentity and the
EDS file's `[Device]` give them. Studio writes both tables from an imported EDS file ("Export to
the device catalog …", Studio 0.999.237).

A device with a port `bus = "ethernet-ip"`, `role = "adapter"` and `[communication.ethernetip]`
is offered under "+ Device …" (Studio 0.999.238) and starts with the catalog's connection; its
`[identity.ethernetip]` becomes the electronic key without a revision, and a ListIdentity answer with
the same `vendor_id`, `device_type` and `product_code` is recognised as this device (`product_code`
is required).

### PROFINET devices from their GSDML

A PROFINET device's `[communication.profinet]` is written from the maker's GSDML file, never by
hand, and **only into the user's own devices**, not into this catalog (which has the device and
its `[identity.profinet]` from what it answers in DCP). Studio does it with Device view → Module
catalog → "Import GSDML file …"; Procerion's PROFINET driver writes the same tables:

```text
procerion-profinet gsdml GSDML-V2.xx-Vendor-Device-yyyymmdd.xml                 # what the file holds
procerion-profinet gsdml GSDML-….xml --dap "DAP 1" --catalog                     # the tables
```

`[communication.profinet]` has the device access point (`access_point` = its GSDML ID, `ident`,
`slots`, `object_index` (the instance of its object UUID), `min_device_interval` and `send_clock` in units of 31.25 µs, `reduction_ratios`,
`max_input`, `max_output`), the head's own submodules (`[[communication.profinet.submodule]]`:
`subslot`, `ident`, `input` and `output` bytes, `api` when not 0) and every module that fits
(`[[communication.profinet.module]]`: `id`, `order`, `name`, `ident`, `slots`, `fixed`, with
submodules the same way (with `name`, and `use = "default"` or `"alternative"` when the module offers several for one subslot) and `[[….record]]` parameter records: `index`, `transfer`, `data` = the
default bytes in hexadecimal). A submodule whose data holds numbers of more than one byte has
`input_types`/`output_types`: the GSDML data type of every item in order (`Integer16`, `Float32`,
`OctetString[4]` with its length); without them every byte stands for itself. PROFINET sends
numbers high byte first; the driver turns them around for the runtime's process image and puts
such a submodule's data at a multiple of its widest number (at most 4), so Studio can give them
`%IW`/`%ID` addresses. Studio matches rack modules to `order`. The GSDML file itself is the
maker's and is not in the catalog.

A parameter record may also have `name` and `fields` (from v3.4.0): the key of its list of settings in
`[communication.profinet.fields]`, where each list is written once however many submodules share it
(the WAGO 750-375 has 208 lists for its 369 modules). A setting is an inline table: `name`, `group`
(the GSDML menu it stands in, such as a channel; left out when none), `byte`, `bit` (left out when 0),
`type` (`Bit`, `BitArea`, `Unsigned8/16/32` or `Integer8/16/32`), `bits` of a `BitArea`, `default`,
`allowed` (the GSDML's `AllowedValues`, such as `0..2` or `1 3 5`; left out = any value of the type)
and `values`: the key of the named values in `[communication.profinet.values]` (`[{ value, text }]`).
Only the settings the GSDML lets a user change and see are listed; the others keep their default bytes.
Studio shows them per module, keeps the changed ones in the project and sends the records with them
filled in; the driver writes those bytes instead of `data`.

### Modbus couplers with a process image

A Modbus TCP coupler whose modules make one process image has `profile = "process-image"` in
`[communication.modbus]`, and the registers the runtime uses (numbers or `"0x…"` texts):

| Key | Meaning |
|-----|---------|
| `inputs`, `outputs` | `{ function, start }`: where the image starts (inputs read with function 4, outputs written with 16) |
| `image_sizes` | The image sizes in bits: `analog_out_bits`, `analog_in_bits`, `digital_out_bits`, `digital_in_bits` (WAGO), or `out_bits` and `in_bits` for a coupler with two registers |
| `watchdog` | `{ time, restart, unit_ms }` (WAGO 750-362), `{ kind = "timer", time, reset, remaining, unit_ms }` for a watchdog kept alive by rising edges on bit 0 of `reset` and started again by bit 8, or `false` |
| `module_list` | `{ start, count }` (WAGO: the coupler's number, then one code per module), `{ kind = "identifiers", count, start, offsets, output_base }` for 32-bit module IDs with each module's bit offsets (from v3.5.0, runtime v0.54.0), or `false` |
| `packing` | `slot-order`: the modules in slot order, byte by byte, a module of two bytes or more on a whole register (Weidmüller u-remote); left out: the K-bus way, word modules first and then the digital bits |

### EtherCAT terminals (`[communication.ethercat]`, from v3.6.0)

A coupler whose terminals are EtherCAT slaves of their own (EK1100) has `packing = "line-order"`: Studio lays out the terminals in slot order, each terminal's data from the next multiple of its alignment (the widest 16-, 32- or 64-bit entry on a byte boundary), and the EtherCAT driver (0.2.0) places them the same way.

A terminal has `[identity.ethercat]` (`vendor_id`, `product_code`; no revision, a scan does not report it) and `[process]`. In the user's own devices it may also have `kind = "bytes"` with the entries of its default PDO assignment in the order they lie, written from the manufacturer's ESI file (Studio: Device view → EtherCAT coupler → "Import ESI file …" → "Add to own devices"); this catalog has none:

| Key | Meaning |
|---|---|
| `inputs`, `outputs` | Arrays of `{ pdo, name, index, sub, bits, type }` (TxPdo = inputs, RxPdo = outputs); padding as `{ bits = n }` |

Each entry becomes an address: a bit a BOOL (a field of several bits one BOOL per bit), 8/16/32/64 bits on a multiple of their size `%IB`/`%IW`/`%ID`/`%IL` with the IEC type, anything else its bytes. A terminal without entries (as in this catalog) follows its `[process]`. A passive terminal (end cap) has no identity and takes no place.

An I/O module behind an identifier list has `[identity.modbus] module_id`, the ID the coupler
lists for it.

`vendors/wago/devices/750-362.toml` describes how the Modbus driver talks to the coupler;
`vendors/weidmuller/devices/UR20-FBC-MOD-TCP.toml` a coupler with an identifier list;
`vendors/beckhoff/devices/EK1100.toml` how an EtherCAT scan recognises the coupler.

## Adding a manufacturer or a bus

1. `vendors/<vendor>/vendor.toml`, and the backplane in `buses/` with `vendor` set.
2. The devices with ports on it. Facts only from the manufacturer's public documents, and
   `source` naming the document.
3. Until Studio knows a bus's `layout`, it lists the devices and checks how they connect,
   but does not compute addresses for them.
