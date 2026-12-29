import base64
import csv
import io
import json
import re
import textwrap
import zipfile
from fastapi import HTTPException


def table(values):
    if not values:
        return []
    if len(values)>1501 or max(map(len, values))>50:
        raise HTTPException(422, "Use up to 1,500 rows and 50 columns.")
    heads = [str(h or "").strip() or f"Column {i+1}" for i,h in enumerate(values[0])]
    if not heads or len(set(heads))!=len(heads) or any(len(row)>len(heads) for row in values):
        raise HTTPException(422, "Use a unique header for each column.")
    return [{h:str(row[i]) if i<len(row) and row[i] is not None else "" for i,h in enumerate(heads)} for row in values[1:]]


def parse(name, body):
    ext = name.lower().rsplit(".",1)[-1]
    if len(body)>3_000_000:
        raise HTTPException(413, "Select a file under 3 MB.")
    data, rows, image = "", [], None
    stream = io.BytesIO(body)
    try:
        if ext in ("xlsx","docx","pptx"):
            with zipfile.ZipFile(stream) as z:
                if len(z.filelist)>1500 or sum(i.file_size for i in z.filelist)>18_000_000:
                    raise ValueError
            stream.seek(0)
        if ext == "xlsx":
            import openpyxl
            wb = openpyxl.load_workbook(stream,read_only=True,data_only=True)
            sheet = wb.active
            if (sheet.max_row or 0)>1501 or (sheet.max_column or 0)>50:
                raise ValueError
            rows = table(list(sheet.iter_rows(values_only=True,max_row=min(sheet.max_row or 1502,1502),max_col=min(sheet.max_column or 51,51))))
            wb.close()
        elif ext=="docx":
            from docx import Document
            doc = Document(stream)
            data = "\n".join(p.text for p in doc.paragraphs)
            data += "\n".join(c.text for t in doc.tables for r in t.rows for c in r.cells)
        elif ext=="pptx":
            from pptx import Presentation
            data = "\n".join(s.text for slide in Presentation(stream).slides for s in slide.shapes if s.has_text_frame)
        elif ext=="pdf":
            from pypdf import PdfReader
            pdf = PdfReader(stream)
            if len(pdf.pages)>40:
                raise HTTPException(422, "Choose a PDF of up to 40 pages.")
            data = "\n".join(p.extract_text() or "" for p in pdf.pages)
            if not data.strip():
                raise HTTPException(422, "This PDF has no text layer. Upload a page as an image instead.")
        elif ext in ("png","jpg","jpeg","webp"):
            from PIL import Image
            pic = Image.open(stream)
            if pic.width*pic.height>12000000:
                raise ValueError
            pic.thumbnail((1600,1600))
            clean = io.BytesIO()
            pic.convert("RGB").save(clean,format="JPEG",quality=85)
            image = {"mime_type":"image/jpeg","data":base64.b64encode(clean.getvalue()).decode()}
        elif ext in ("csv","tsv"):
            data = body.decode("utf-8-sig")
            rows = table(list(csv.reader(io.StringIO(data), delimiter="\t" if ext=="tsv" else ",")))
            data = ""
        elif ext in ("json","txt","md"):
            data = body.decode("utf-8-sig")
            if ext=="json":
                obj = json.loads(data)
                if isinstance(obj,list) and obj and all(isinstance(r,dict) for r in obj):
                    columns = list(dict.fromkeys(k for row in obj for k in row))
                    if len(columns)>50 or len(obj)>1500:
                        raise ValueError
                    rows = table([columns]+[[row.get(k,"") for k in columns] for row in obj])
                    data = ""
        else:
            raise HTTPException(422, "Unsupported file type.")
    except HTTPException:
        raise
    except Exception:
        raise HTTPException(422, "Could not read this file. Check the format, size and column headers.")
    return data[:20000], rows, image


def export(kind, title, text, rows):
    buf = io.BytesIO()
    columns = list(dict.fromkeys(k for row in rows for k in row))
    if len(columns)>50 or len(rows)>1500:
        raise HTTPException(413, "Too many rows or columns.")
    matrix = [columns]+[[str(r.get(k,"")) for k in columns] for r in rows] if rows else [["Result"],[text]]
    lines = [text]+["  |  ".join(r) for r in matrix if rows]
    if kind=="json":
        return json.dumps(rows or {"result":text},ensure_ascii=False,indent=2).encode()
    if kind=="csv":
        out=io.StringIO()
        writer=csv.writer(out)
        for row in matrix:
            writer.writerow(["'"+v if v.lstrip().startswith(("=","+","-","@")) else v for v in row])
        return out.getvalue().encode("utf-8-sig")
    if kind=="xlsx":
        from openpyxl import Workbook
        from openpyxl.styles import Font, PatternFill, Alignment
        from openpyxl.utils import get_column_letter
        wb=Workbook()
        ws=wb.active
        ws.title="Sandtable"
        ws.freeze_panes="A2"
        for i,row in enumerate(matrix,1):
            for j,v in enumerate(row,1):
                c=ws.cell(i,j,re.sub(r"[\x00-\x08\x0b\x0c\x0e-\x1f]","",v))
                c.data_type="s"
                c.alignment=Alignment(wrap_text=True, vertical="top")
                if i==1:
                    c.font=Font(color="FFFFFF",bold=True)
                    c.fill=PatternFill("solid",fgColor="14614C")
                    ws.column_dimensions[get_column_letter(j)].width=34 if rows else 90
        ws.auto_filter.ref=ws.dimensions
        wb.save(buf)
    elif kind=="docx":
        from docx import Document
        doc=Document()
        doc.add_heading(title,0)
        for line in lines:
            doc.add_paragraph(line)
        doc.save(buf)
    elif kind=="pptx":
        from pptx import Presentation
        from pptx.util import Inches,Pt
        deck=Presentation()
        parts=[p for line in lines for p in textwrap.wrap(line,65)]
        if len(parts)>600:
            raise HTTPException(413, "This result is too long for slides. Choose Excel or Word.")
        for i in range(0,max(1,len(parts)),12):
            slide=deck.slides.add_slide(deck.slide_layouts[6])
            h=slide.shapes.add_textbox(Inches(.6), Inches(.4), Inches(9), Inches(.7)).text_frame
            h.text=title[:42]
            h.paragraphs[0].font.size=Pt(25)
            body=slide.shapes.add_textbox(Inches(.6), Inches(1.4), Inches(8.8), Inches(5.7)).text_frame
            body.word_wrap=True
            body.text="\n".join(parts[i:i+12])
            for p in body.paragraphs:
                p.font.size=Pt(16)
        deck.save(buf)
    elif kind=="pdf":
        from reportlab.pdfgen.canvas import Canvas
        from reportlab.lib.pagesizes import A4
        from reportlab.pdfbase import pdfmetrics
        from reportlab.pdfbase.ttfonts import TTFont
        from pathlib import Path
        import reportlab
        pdfmetrics.registerFont(TTFont("Vera",str(Path(reportlab.__file__).parent/"fonts"/"Vera.ttf")))
        doc=Canvas(buf,pagesize=A4)
        y=0
        for line in lines:
            for chunk in textwrap.wrap(line,76) or [""]:
                if y<55:
                    if y: doc.showPage()
                    doc.setFillColorRGB(.07,.30,.24)
                    doc.setFont("Vera",14)
                    doc.drawString(42,790,title[:54])
                    doc.setFont("Vera",9)
                    doc.drawString(42,25,"SANDTABLE    /    "+str(doc.getPageNumber()))
                    doc.setFillColorRGB(.12,.17,.15)
                    doc.setFont("Vera",10)
                    y=754
                doc.drawString(42,y,chunk)
                y-=15
        doc.save()
    else:
        raise HTTPException(422,"Choose an export format.")
    return buf.getvalue()
