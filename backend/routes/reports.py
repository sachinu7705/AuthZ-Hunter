from flask import Blueprint, jsonify, send_file

from backend.services.report_generator import (
    get_report_data,
    generate_pdf_report,
    generate_json_report,
    generate_csv_report
)


report_routes = Blueprint(
    "report_routes",
    __name__
)


@report_routes.get("/api/reports/<int:scan_id>")
def report_preview(scan_id):

    try:

        data = get_report_data(scan_id)

        return jsonify({
            "success": True,
            "report": data
        })

    except ValueError as error:

        return jsonify({
            "success": False,
            "error": str(error)
        }), 404


@report_routes.get(
    "/api/reports/<int:scan_id>/<file_format>"
)
def download_report(scan_id, file_format):

    formats = {

        "pdf": (
            generate_pdf_report,
            "application/pdf"
        ),

        "json": (
            generate_json_report,
            "application/json"
        ),

        "csv": (
            generate_csv_report,
            "text/csv"
        )

    }

    if file_format not in formats:

        return jsonify({
            "success": False,
            "error": "Unsupported report format"
        }), 400

    try:

        data = get_report_data(scan_id)

    except ValueError as error:

        return jsonify({
            "success": False,
            "error": str(error)
        }), 404

    generator, mimetype = formats[file_format]

    report = generator(data)

    response = send_file(
        report,
        mimetype=mimetype,
        as_attachment=True,
        download_name=(
            f"AuthZ-Hunter-Scan-{scan_id}.{file_format}"
        )
    )

    response.headers["Cache-Control"] = "no-store"

    return response

