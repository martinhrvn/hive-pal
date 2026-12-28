---
sidebar_position: 6
title: Harvest Management
description: Track honey harvests across multiple hives with proportional yield calculation and detailed harvest records in Hive-Pal.
keywords: [honey harvest tracking, harvest management, honey yield, beekeeping harvest records]
---

# Harvest Management

Track and manage honey harvests across multiple hives with proportional yield calculation.

## Video Tutorial

<YouTube id="CgC4Ea0SJXE" title="Recording a honey harvest in Hive Pal: from frames to kilos, hive by hive" />

## Starting a Harvest

To begin recording a harvest:

1. Navigate to the main menu
2. Select "Harvest" from the side menu
3. Click "Start Harvest" button
4. Enter the harvest date
5. Select which hives you're harvesting from using checkboxes
6. Input the number of frames you're taking from each selected hive

This creates a **draft harvest entry** that you can edit until you're ready to finalize.

## Recording Yield

After extracting the honey:

1. Open your draft harvest entry
2. Enter the total yield (weight of honey harvested)
3. Review the harvest details
4. Make any necessary adjustments to:
   - Hives included
   - Number of frames per hive
   - Total yield amount

## Finalizing the Harvest

Once you're satisfied with the harvest data:

1. Click "Finalize Harvest"
2. The system automatically:
   - Calculates proportional yield for each hive based on frame count
   - Adds harvest entries to individual hive records
   - Updates the harvest table with the completed harvest

## Traceability

If you label or sell your honey, open a harvest and click "Edit" on the **Traceability** card to record:

- **Lot number**, see [Lots](#lots)
- **Moisture (%)**, the water content of the honey
- **Honey type / floral source**
- **Best before** date

All four are optional. You can change them at any time, even after the harvest is finalized. Finalized harvests are listed with these details on the Reports page and in its CSV and PDF exports.

## Lots

A lot is the honey you put into jars, taken from one harvest or several. Lots have their own page under **Harvests → Lots** in the side menu. A harvest can be in one lot at a time.

<YouTube id="aumVec23CCw" title="Honey lot numbers and QR codes in Hive Pal: from harvest to jar" />

### Creating a lot

- On a harvest's **Traceability** card, click **Generate** to put the harvest in a new lot with the next number.
- Or click **Edit** there and type a lot number. Harvests with the same number share a lot, also across your apiaries.
- Or click **New lot** on the Lots page, then add harvests on the lot's own page.

A new lot takes its honey type and best-before date from its first harvest. After that you edit them on the lot. Deleting a lot keeps its harvests.

### Lot numbers

Open **Lot settings** on the Lots page to choose the pattern for generated numbers. `{{seq}}` is the sequence number and `{{year}}` the year of the harvest. The default, `L{{year}}-{{seq}}`, gives `L2026-001`, `L2026-002` and so on, and starts again each year.

The sequence is shared by all apiaries you own. When someone else edits your apiary, they use your pattern and sequence.

### Public page and QR code

The owner can turn on a **public page** for a lot, which anyone with the link can open without an account. The lot page then shows a QR code to print on labels, as SVG or PNG.

The public page shows:

- the lot number, honey type, bottling and best-before dates, and your producer name from the lot settings
- for each harvest, its date, apiary name, moisture and honey type

Weights, number of hives, notes and the apiary's location are never shown. If you turn the page off, printed codes stop working until you turn it on again. If you delete the lot, they stop working for good.

## Proportional Calculation

The yield distribution works as follows:
- Total frames from all hives are counted
- Each hive's percentage is calculated (hive frames ÷ total frames)
- Yield is distributed proportionally to each hive
- Individual hive records are updated with their share

**Example:** 
- Hive A: 10 frames
- Hive B: 5 frames  
- Total yield: 30kg
- Hive A receives: 20kg (66.7%)
- Hive B receives: 10kg (33.3%)

## Harvest Table

Completed harvests appear in the harvest table showing:
- Harvest date
- Participating hives
- Total frames harvested
- Total yield
- Individual hive contributions

## Best Practices

- **Frame counting**: Be accurate with frame counts for proper yield attribution
- **Draft review**: Take time to review before finalizing
- **Timely recording**: Enter yield data soon after extraction
- **Consistent units**: Use the same weight units across all harvests