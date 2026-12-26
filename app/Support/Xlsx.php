<?php

namespace App\Support;

class Xlsx
{
    public static function build(array $sheets): string
    {
        $tmp = tempnam(sys_get_temp_dir(), 'xlsx_');
        $zip = new \ZipArchive;
        $zip->open($tmp, \ZipArchive::CREATE | \ZipArchive::OVERWRITE);

        $zip->addFromString('[Content_Types].xml', '<?xml version="1.0" encoding="UTF-8" standalone="yes"?><Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types"><Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/><Default Extension="xml" ContentType="application/xml"/><Override PartName="/xl/workbook.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.sheet.main+xml"/><Override PartName="/xl/worksheets/sheet1.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.worksheet+xml"/><Override PartName="/xl/sharedStrings.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.sharedStrings+xml"/></Types>');

        $zip->addFromString('_rels/.rels', '<?xml version="1.0" encoding="UTF-8" standalone="yes"?><Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships"><Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/officeDocument" Target="xl/workbook.xml"/></Relationships>');

        $strings = [];
        $stringIndex = [];
        foreach ($sheets as $sheet) {
            foreach ($sheet['headers'] as $h) {
                if (! isset($stringIndex[$h])) {
                    $stringIndex[$h] = count($strings);
                    $strings[] = $h;
                }
            }
            foreach ($sheet['rows'] as $row) {
                foreach ($row as $cell) {
                    $val = (string) $cell;
                    if (! is_numeric($val) && $val !== '' && ! isset($stringIndex[$val])) {
                        $stringIndex[$val] = count($strings);
                        $strings[] = $val;
                    }
                }
            }
        }

        $ss = '<?xml version="1.0" encoding="UTF-8" standalone="yes"?><sst xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main" count="'.count($strings).'" uniqueCount="'.count($strings).'">';
        foreach ($strings as $s) {
            $ss .= '<si><t>'.htmlspecialchars($s, ENT_XML1, 'UTF-8').'</t></si>';
        }
        $ss .= '</sst>';
        $zip->addFromString('xl/sharedStrings.xml', $ss);

        $wb = '<?xml version="1.0" encoding="UTF-8" standalone="yes"?><workbook xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main" xmlns:r="http://schemas.openxmlformats.org/officeDocument/2006/relationships"><sheets>';
        foreach ($sheets as $i => $sheet) {
            $wb .= '<sheet name="'.htmlspecialchars($sheet['name'], ENT_XML1, 'UTF-8').'" sheetId="'.($i + 1).'" r:id="rId'.($i + 1).'"/>';
        }
        $wb .= '</sheets></workbook>';
        $zip->addFromString('xl/workbook.xml', $wb);

        $rels = '<?xml version="1.0" encoding="UTF-8" standalone="yes"?><Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">';
        foreach ($sheets as $i => $sheet) {
            $rels .= '<Relationship Id="rId'.($i + 1).'" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/worksheet" Target="worksheets/sheet'.($i + 1).'.xml"/>';
        }
        $rels .= '<Relationship Id="rId'.(count($sheets) + 1).'" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/sharedStrings" Target="sharedStrings.xml"/>';
        $rels .= '</Relationships>';
        $zip->addFromString('xl/_rels/workbook.xml.rels', $rels);
        foreach ($sheets as $i => $sheet) {
            $xml = '<?xml version="1.0" encoding="UTF-8" standalone="yes"?><worksheet xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main"><sheetData>';

            $xml .= '<row r="1">';
            foreach ($sheet['headers'] as $colIdx => $header) {
                $col = self::colLetter($colIdx);
                $idx = $stringIndex[$header];
                $xml .= '<c r="'.$col.'1" t="s"><v>'.$idx.'</v></c>';
            }
            $xml .= '</row>';

            $rowNum = 2;
            foreach ($sheet['rows'] as $row) {
                $xml .= '<row r="'.$rowNum.'">';
                foreach ($row as $colIdx => $cell) {
                    $col = self::colLetter($colIdx);
                    $val = (string) $cell;
                    if (is_numeric($val) && $val !== '') {
                        $xml .= '<c r="'.$col.$rowNum.'"><v>'.htmlspecialchars($val, ENT_XML1, 'UTF-8').'</v></c>';
                    } else {
                        $idx = $stringIndex[$val] ?? null;
                        if ($idx === null) {
                            $idx = count($strings);
                            $strings[] = $val;
                            $stringIndex[$val] = $idx;
                        }
                        $xml .= '<c r="'.$col.$rowNum.'" t="s"><v>'.$idx.'</v></c>';
                    }
                }
                $xml .= '</row>';
                $rowNum++;
            }

            $xml .= '</sheetData></worksheet>';
            $zip->addFromString('xl/worksheets/sheet'.($i + 1).'.xml', $xml);
        }

        $zip->close();
        $content = file_get_contents($tmp);
        unlink($tmp);

        return $content;
    }

    private static function colLetter(int $index): string
    {
        $letter = '';
        $index++;
        while ($index > 0) {
            $index--;
            $letter = chr(65 + ($index % 26)).$letter;
            $index = intdiv($index, 26);
        }

        return $letter;
    }
}
