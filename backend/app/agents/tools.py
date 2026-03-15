"""Function calling tool definitions for the Gemini agent."""

from google.genai import types

APPOINTMENT_TOOLS = [
    types.Tool(
        function_declarations=[
            types.FunctionDeclaration(
                name="check_available_slots",
                description="Check available appointment slots for a specific doctor on a given date. Use this when a patient asks about availability.",
                parameters=types.Schema(
                    type="OBJECT",
                    properties={
                        "doctor_name": types.Schema(type="STRING", description="Name of the doctor"),
                        "date": types.Schema(type="STRING", description="Date in YYYY-MM-DD format"),
                    },
                    required=["doctor_name", "date"],
                ),
            ),
            types.FunctionDeclaration(
                name="book_appointment",
                description="Book an appointment for a patient with a specific doctor at a specific date and time.",
                parameters=types.Schema(
                    type="OBJECT",
                    properties={
                        "doctor_name": types.Schema(type="STRING", description="Name of the doctor"),
                        "date": types.Schema(type="STRING", description="Appointment date in YYYY-MM-DD format"),
                        "time": types.Schema(type="STRING", description="Appointment time in HH:MM format (24-hour)"),
                        "patient_name": types.Schema(type="STRING", description="Full name of the patient"),
                        "reason": types.Schema(type="STRING", description="Reason for the visit"),
                    },
                    required=["doctor_name", "date", "time", "patient_name"],
                ),
            ),
            types.FunctionDeclaration(
                name="cancel_appointment",
                description="Cancel an existing upcoming appointment for the patient.",
                parameters=types.Schema(
                    type="OBJECT",
                    properties={
                        "reason": types.Schema(type="STRING", description="Reason for cancellation"),
                    },
                    required=[],
                ),
            ),
            types.FunctionDeclaration(
                name="get_patient_appointments",
                description="Get a list of upcoming appointments for the patient.",
                parameters=types.Schema(
                    type="OBJECT",
                    properties={},
                    required=[],
                ),
            ),
        ]
    )
]
